/* Quasselfuchs – Grafiken (alles eigene SVGs) */

function foxSVG(mood = 'happy', size = 120) {
  const eyes = mood === 'cheer'
    ? `<path d="M64 112 Q75 100 86 112" stroke="#2B2D42" stroke-width="6" fill="none" stroke-linecap="round"/>
       <path d="M114 112 Q125 100 136 112" stroke="#2B2D42" stroke-width="6" fill="none" stroke-linecap="round"/>`
    : mood === 'sad'
    ? `<circle cx="75" cy="112" r="8" fill="#2B2D42"/><circle cx="125" cy="112" r="8" fill="#2B2D42"/>
       <path d="M62 96 L86 102" stroke="#2B2D42" stroke-width="4" stroke-linecap="round"/><path d="M138 96 L114 102" stroke="#2B2D42" stroke-width="4" stroke-linecap="round"/>`
    : `<circle cx="75" cy="110" r="9" fill="#2B2D42"/><circle cx="125" cy="110" r="9" fill="#2B2D42"/>
       <circle cx="78" cy="107" r="3" fill="#fff"/><circle cx="128" cy="107" r="3" fill="#fff"/>`;
  const mouth = mood === 'sad'
    ? `<path d="M90 160 Q100 152 110 160" stroke="#2B2D42" stroke-width="4" fill="none" stroke-linecap="round"/>`
    : mood === 'cheer'
    ? `<path d="M86 150 Q100 172 114 150 Z" fill="#C2334A"/>`
    : `<path d="M88 152 Q100 162 112 152" stroke="#2B2D42" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  return `<svg class="fox" width="${size}" height="${size}" viewBox="0 0 200 200" aria-label="Fips der Fuchs">
    <path d="M38 28 L90 66 L46 100 Z" fill="#FF7A3D"/><path d="M49 44 L76 66 L52 86 Z" fill="#7A2E14"/>
    <path d="M162 28 L110 66 L154 100 Z" fill="#FF7A3D"/><path d="M151 44 L124 66 L148 86 Z" fill="#7A2E14"/>
    <path d="M100 56 C148 56 172 86 172 116 C172 150 136 176 100 179 C64 176 28 150 28 116 C28 86 52 56 100 56 Z" fill="#FF7A3D"/>
    <path d="M28 116 C46 124 76 128 100 179 C64 176 30 152 28 116 Z" fill="#FFF4EA"/>
    <path d="M172 116 C154 124 124 128 100 179 C136 176 170 152 172 116 Z" fill="#FFF4EA"/>
    <path d="M84 60 Q100 82 116 60 Z" fill="#FFF4EA" opacity=".85"/>
    ${eyes}
    <ellipse cx="60" cy="132" rx="9" ry="5" fill="#FF8FA3" opacity=".55"/><ellipse cx="140" cy="132" rx="9" ry="5" fill="#FF8FA3" opacity=".55"/>
    <ellipse cx="100" cy="140" rx="11" ry="8" fill="#2B2D42"/><ellipse cx="96" cy="137" rx="3" ry="2" fill="#fff" opacity=".7"/>
    ${mouth}
  </svg>`;
}

function avatarSVG(look, size = 64) {
  const { skin, hair, style, shirt, bg } = look;
  let back = '', front = '';
  if (style === 'long') {
    back = `<path d="M24 50 C22 26 40 16 50 16 C62 16 78 26 76 50 L78 80 L22 80 Z" fill="${hair}"/>`;
    front = `<path d="M30 44 C30 26 44 20 50 20 C60 20 72 28 70 44 C62 36 52 34 30 44 Z" fill="${hair}"/>`;
  } else if (style === 'bun') {
    back = `<circle cx="50" cy="16" r="10" fill="${hair}"/>`;
    front = `<path d="M29 46 C28 28 42 20 50 20 C60 20 72 28 71 46 C64 34 40 32 29 46 Z" fill="${hair}"/>`;
  } else if (style === 'curly') {
    front = `<g fill="${hair}"><circle cx="34" cy="34" r="9"/><circle cx="44" cy="26" r="10"/><circle cx="56" cy="26" r="10"/><circle cx="66" cy="34" r="9"/><circle cx="30" cy="44" r="6"/><circle cx="70" cy="44" r="6"/></g>`;
  } else if (style === 'chef') {
    front = `<path d="M31 42 C31 32 40 28 50 28 C60 28 69 32 69 42 Z" fill="${hair}"/>
      <rect x="33" y="22" width="34" height="12" rx="3" fill="#fff" stroke="#E5E5E5"/>
      <circle cx="38" cy="16" r="9" fill="#fff"/><circle cx="50" cy="12" r="10" fill="#fff"/><circle cx="62" cy="16" r="9" fill="#fff"/>`;
  } else if (style === 'cap') {
    front = `<path d="M29 42 C29 26 40 20 50 20 C60 20 71 26 71 42 Z" fill="${shirt}"/><path d="M60 40 L84 42 L70 46 Z" fill="${shirt}"/><circle cx="50" cy="21" r="3" fill="#fff"/>`;
  } else if (style === 'bald') {
    front = '';
  } else { // short
    front = `<path d="M30 46 C28 28 40 20 50 20 C62 20 72 28 70 46 C66 36 60 32 50 32 C42 32 34 36 30 46 Z" fill="${hair}"/>`;
  }
  return `<svg class="avatar" width="${size}" height="${size}" viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="50" fill="${bg}"/>
    <clipPath id="c${size}${skin.slice(1)}${style}"><circle cx="50" cy="50" r="50"/></clipPath>
    <g clip-path="url(#c${size}${skin.slice(1)}${style})">
      ${back}
      <path d="M18 100 C18 78 32 70 50 70 C68 70 82 78 82 100 Z" fill="${shirt}"/>
      <rect x="44" y="60" width="12" height="14" rx="5" fill="${skin}"/>
      <circle cx="50" cy="46" r="21" fill="${skin}"/>
      ${front}
      <circle cx="42" cy="48" r="2.6" fill="#2B2D42"/><circle cx="58" cy="48" r="2.6" fill="#2B2D42"/>
      <ellipse cx="37" cy="55" rx="3.5" ry="2" fill="#FF8FA3" opacity=".5"/><ellipse cx="63" cy="55" rx="3.5" ry="2" fill="#FF8FA3" opacity=".5"/>
      <path d="M44 56 Q50 61 56 56" stroke="#2B2D42" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    </g>
  </svg>`;
}

const AVATARS = [
  { fox: true, bg: '#FFE8D1' },
  { skin: '#F1C27D', hair: '#3B2219', style: 'long', shirt: '#FF5A5F', bg: '#FFE3E3' },
  { skin: '#FFDBC4', hair: '#E8B94A', style: 'short', shirt: '#1FB5A8', bg: '#D9F5F2' },
  { skin: '#8D5524', hair: '#1E1A17', style: 'curly', shirt: '#FFC93C', bg: '#FFF3C4' },
  { skin: '#E0AC69', hair: '#6B4226', style: 'bun', shirt: '#8B5CF6', bg: '#EDE4FF' },
  { skin: '#FFDBC4', hair: '#C0392B', style: 'long', shirt: '#3A86FF', bg: '#DCEBFF' },
  { skin: '#C68642', hair: '#1E1A17', style: 'cap', shirt: '#FF7A3D', bg: '#FFE8D1' },
  { skin: '#F1C27D', hair: '#2B2D42', style: 'short', shirt: '#3DCC6E', bg: '#DFF7E7' },
  { skin: '#8D5524', hair: '#2B2D42', style: 'bun', shirt: '#FF5A5F', bg: '#FFE3E3' },
  { skin: '#FFDBC4', hair: '#8D99AE', style: 'bald', shirt: '#2B2D42', bg: '#E9ECF2' },
  { skin: '#E0AC69', hair: '#E8B94A', style: 'curly', shirt: '#FF8FA3', bg: '#FFE3EA' },
  { skin: '#C68642', hair: '#6B4226', style: 'long', shirt: '#1FB5A8', bg: '#D9F5F2' },
];

function userAvatar(idx, size = 64) {
  const a = AVATARS[idx] || AVATARS[0];
  if (a.fox) return `<div class="fox-avatar" style="width:${size}px;height:${size}px;background:${a.bg}">${foxSVG('happy', size * 0.92)}</div>`;
  return avatarSVG(a, size);
}

function charAvatar(key, size = 64) {
  return avatarSVG(CHARACTERS[key].look, size);
}

function chestSVG(open = false, size = 90, color = '#FFC93C') {
  return `<svg width="${size}" height="${size}" viewBox="0 0 100 100" class="chest${open ? ' open' : ''}">
    <ellipse cx="50" cy="90" rx="36" ry="6" fill="#000" opacity=".12"/>
    <rect x="14" y="46" width="72" height="40" rx="8" fill="#B5651D"/>
    <rect x="14" y="46" width="72" height="10" fill="#8B4513"/>
    <rect x="44" y="46" width="12" height="40" fill="${color}"/>
    ${open
      ? `<g><path d="M18 46 L82 46 L76 20 L24 20 Z" fill="#C97A2B"/><rect x="44" y="20" width="12" height="26" fill="${color}"/>
         <circle cx="34" cy="40" r="5" fill="#FFE066"/><circle cx="66" cy="38" r="4" fill="#FFE066"/><circle cx="50" cy="34" r="6" fill="#7FE7FF"/></g>`
      : `<path d="M14 46 C14 26 30 18 50 18 C70 18 86 26 86 46 Z" fill="#C97A2B"/>
         <rect x="44" y="18" width="12" height="28" fill="${color}"/>
         <rect x="42" y="42" width="16" height="14" rx="3" fill="${color}" stroke="#8B4513" stroke-width="2"/>`}
  </svg>`;
}

function appIconSVG() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2FD3C4"/><stop offset="1" stop-color="#159A8F"/></linearGradient></defs>
    <rect width="512" height="512" fill="url(#g)"/>
    <g transform="translate(76 110) scale(1.8)">${foxSVG('happy', 200).replace(/<svg[^>]*>/, '').replace('</svg>', '')}</g>
    <g transform="translate(330 58)">
      <path d="M0 40 C0 18 18 0 40 0 L110 0 C132 0 150 18 150 40 C150 62 132 80 110 80 L44 80 L18 104 L24 78 C10 72 0 58 0 40 Z" fill="#fff"/>
      <circle cx="45" cy="40" r="10" fill="#FF7A3D"/><circle cx="75" cy="40" r="10" fill="#FF7A3D"/><circle cx="105" cy="40" r="10" fill="#FF7A3D"/>
    </g>
  </svg>`;
}
