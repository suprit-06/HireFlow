import { auth, clerkClient, currentUser } from '@clerk/nextjs/server';
import { NextRequest, NextResponse } from 'next/server';
import { sessionFetch } from '../../../../lib/sessionApi';
import { fields, readProfile, resumeLimit } from '../../../../lib/profile';

function reply(body: object, status = 200) {
  return NextResponse.json(body, {status, headers:{'Cache-Control':'no-store'}});
}

async function account(request: NextRequest) {
  const {userId} = await auth();
  // A different account may have signed in while this tab was open.
  if (!userId || userId !== request.headers.get('x-profile-user') ||
      request.headers.get('origin') !== (process.env.HIREFLOW_ORIGIN || request.nextUrl.origin)) return null;
  return userId;
}

export async function POST(request: NextRequest) {
  const userId = await account(request);
  if (!userId) return reply({error:'Your session changed. Reload and sign in again.'},401);
  const length = Number(request.headers.get('content-length'));
  if (!Number.isSafeInteger(length) || length <= 0 || length > resumeLimit + 65536) {
    return reply({error:'Choose a file up to 5 MB.'},413);
  }
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data;')) {
    return reply({error:'Expected a resume upload.'},415);
  }
  const user = await currentUser();
  if (!user || user.privateMetadata.profileComplete === true) {
    return reply({error:'Profile already set up. Reload your profile.'},409);
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File) || !file.size || !/\.(pdf|docx)$/i.test(file.name) || file.size > resumeLimit) {
    return reply({error:'Choose a PDF or DOCX resume up to 5 MB.'},400);
  }
  const upload = new FormData();
  upload.set('file', file);
  try {
    const {getToken} = await auth();
    const response = await sessionFetch(getToken, '/profile/resume', {
      method:'POST', body:upload, signal:AbortSignal.timeout(100000),
    });
    const data = await response.json();
    if (!response.ok || !data.profile) {
      return reply({error:typeof data.detail === 'string' ? data.detail : 'Could not read this resume.'},
        response.ok ? 502 : response.status);
    }
    // Remember the upload step without putting the file or unconfirmed text in Clerk.
    const client = await clerkClient();
    await client.users.updateUserMetadata(userId, {privateMetadata:{resumeUploaded:true}});
    return reply({profile:readProfile(data.profile), limited:!!data.limited});
  } catch {
    return reply({error:'The resume service is unavailable. Please try again.'},503);
  }
}

export async function PATCH(request: NextRequest) {
  const userId = await account(request);
  if (!userId) return reply({error:'Your session changed. Reload and sign in again.'},401);
  const user = await currentUser();
  if (user?.privateMetadata.resumeUploaded !== true || user.privateMetadata.profileComplete === true) {
    return reply({error:'Upload your resume first or reload to see your existing profile.'},409);
  }
  const length = Number(request.headers.get('content-length'));
  if (!Number.isSafeInteger(length) || length <= 0 || length > 8192) {
    return reply({error:'Invalid profile size.'},413);
  }
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return reply({error:'Expected JSON.'},415);
  }
  const data = await request.json().catch(() => null);
  if (!data || fields.some(([key,,limit]) => typeof data[key] !== 'string' || data[key].length > limit)
      || !data.name.trim()) {
    return reply({error:'Check your profile fields and enter a display name.'},400);
  }
  try {
    const client = await clerkClient();
    await client.users.updateUserMetadata(userId, {
      privateMetadata:{profileComplete:true, resumeUploaded:null},
      unsafeMetadata:{hireflow:readProfile(data)},
    });
    return reply({saved:true});
  } catch {
    return reply({error:'Could not save your details. Please try again.'},503);
  }
}
