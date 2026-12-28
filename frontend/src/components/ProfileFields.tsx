import { type ChangeEvent } from 'react';
import { fields, type Profile } from '../lib/profile';

export default function ProfileFields({draft, onChange, disabled, autoFocus = false}: {
  draft: Profile; onChange: (value: Profile) => void; disabled: boolean; autoFocus?: boolean;
}) {
  return <>{fields.map(([key,label,limit,placeholder]) => {
    const props = { maxLength:limit, placeholder, value:draft[key], disabled,
      onChange:(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({...draft,[key]:e.target.value}) };
    return <label key={key}>{label}
      {key === 'bio' ? <textarea rows={3} {...props}/> :
        <input {...props} required={key === 'name'} autoFocus={autoFocus && key === 'name'}
          autoComplete={key === 'name' ? 'name' : 'off'}/>}
      {key === 'skills' && <small>Separate skills with commas.</small>}
      {key === 'name' && !draft.name.trim() && <small role="alert">Enter a display name.</small>}
    </label>;
  })}</>;
}
