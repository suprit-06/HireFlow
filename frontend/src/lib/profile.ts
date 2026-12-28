export const fields = [
  ['name','Display name',80,'Your name'],
  ['role','Target role',90,'e.g. Product designer'],
  ['location','Location',90,'City or region'],
  ['skills','Skills and tools',160,'e.g. Figma, React, SQL'],
  ['bio','About you',280,'What work do you enjoy? What are you looking for?'],
] as const;

export type Profile = Record<typeof fields[number][0], string>;
export const resumeLimit = 5 * 1024 * 1024;

export function readProfile(value: unknown, fallback = ''): Profile {
  const data = value && typeof value === 'object' ? value as Partial<Profile> : {};
  const profile = {} as Profile;
  for (const [key,,limit] of fields) {
    const text = data[key];
    profile[key] = typeof text === 'string' ? text.trim().slice(0,limit) : '';
  }
  profile.name ||= fallback;
  return profile;
}
