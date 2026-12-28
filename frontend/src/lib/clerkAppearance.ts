import type { ClerkProvider } from '@clerk/nextjs';
import type { ComponentProps } from 'react';

export const clerkAppearance: ComponentProps<typeof ClerkProvider>['appearance'] = {
  variables: {
    colorPrimary: '#ffab71', colorPrimaryForeground: '#211409',
    colorBackground: '#101116', colorForeground: '#f6f5f7',
    colorMuted: '#202127', colorMutedForeground: '#b5b4bd',
    colorInput: '#090a0f', colorInputForeground: '#f6f5f7',
    colorNeutral: '#f5f5f7', colorBorder: '#34353c',
    colorDanger: '#ffa396', colorRing: '#ffad77',
    colorModalBackdrop: '#04040acd', colorShadow: '#000000',
    fontFamily: '"Manrope Variable", Arial, sans-serif',
    fontFamilyButtons: 'inherit', borderRadius: '12px', fontSize: '15px',
  },
  elements: {
    cardBox: {border: '1px solid #ffffff21', borderRadius: '22px', boxShadow: '0 22px 65px #0004'},
    headerTitle: {letterSpacing: '-0.035em', fontSize: '25px'},
    formButtonPrimary: {minHeight: '45px', background: 'linear-gradient(#ffac70, #f18745)', color: '#211409', fontWeight: 700},
    socialButtonsBlockButton: {minHeight: '44px', background: '#1a1b22', color: '#f5f5f7'},
    formFieldInput: {minHeight: '45px'},
    footerActionLink: {color: '#ffbc85'},
  },
};
