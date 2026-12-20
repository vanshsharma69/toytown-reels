// Brand, caption and outro settings: change these first. "Toy Town" is a made-up sample brand.
export const BRAND: {firstWord: string; site: string; tld: string; contact: string; primary: string; accent: string; action: string; highlight: string} = {
  firstWord: '', // first word of your brand name as it appears in the captions, so that a new caption always starts there
  site: 'toytown',
  tld: '.example',
  contact: 'Follow for the next story', // '' hides this card
  primary: '#5b3fa0', // boards and website card
  accent: '#ff9d2e', // frames
  action: '#16805f', // offer card
  highlight: '#ffd54a', // the important word on dark cards
};

/** Outro offer card. `hot` pieces use the highlight colour. Only write offers that are true. */
export const OUTRO_OFFER: {t: string; hot?: boolean}[] = [{t: 'Every town has a '}, {t: 'story', hot: true}];

/** Caption words shown in yellow (any case, punctuation is ignored). */
export const KEY_WORDS = 'town mondays monday illegal sunday clock tuesday no watch perfect baker math nobody eat question croissant four hundred mayor law fine back second never done'.split(' ');
