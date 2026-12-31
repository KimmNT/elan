/** An illustrated close-up of the scent bar. Shelf objects and workbench controls are mounted separately. */
export function tabletopIllustration(id: string, mode: 'mix' | 'wrap' = 'mix') {
  const key = id.replace(/[^a-zA-Z0-9_-]/g, '-')
  const paint = (name: string) => `url(#${key}-${name})`
  const shelf = (y: number) => `
    <g transform="translate(0 ${y})">
      <path d="M14 3h972v22H14z" fill="${paint('under-shelf')}"/>
      <path d="M31-9h938l17 9H14z" fill="#b67f6a"/>
      <path d="M31-9h938l8 4H23z" fill="#68433e" opacity=".28"/>
      <path d="M15 0h970v9H15z" fill="${paint('walnut')}"/>
      <path d="M17 1h966v2H17z" fill="${paint('brass')}"/>
      <path d="M17 8h966" stroke="#55372f" stroke-width="1.5"/>
    </g>`
  const display = mode === 'mix' ? `
    <g>
      <ellipse cx="494" cy="110" rx="79" ry="5" fill="#4d2c2b" opacity=".24"/>
      <path d="M431 103l4-57 126 3 4 54z" fill="#5a3633" opacity=".48"/>
      <rect x="425" y="43" width="136" height="66" rx="4" fill="${paint('walnut')}" stroke="#694339" stroke-width="1.5"/>
      <rect x="430" y="48" width="126" height="56" rx="2" fill="#e2c698" stroke="#be9367"/>
      <rect x="434" y="52" width="118" height="48" rx="1.5" fill="#f0e1c2" stroke="#c6a67e"/>
      <path d="M442 58h102m-102 35h102" stroke="#d2b68f"/>
      <text x="493" y="82" fill="#65483f" text-anchor="middle" font-size="25" font-family="Georgia, serif" font-style="italic">élan</text>
      <path d="M454 78q8-7 15 0-7 0-12 5m76-5q-8-7-15 0 7 0 12 5" fill="none" stroke="#82906b" stroke-width="1.3"/>
    </g>
    <g stroke-linejoin="round">
      <ellipse cx="840" cy="111" rx="51" ry="4" fill="#4d2c2b" opacity=".23"/>
      <path d="M804 92l7-6h64l-6 6z" fill="#c09178"/>
      <path d="M804 92h65v16h-65q-4-8 0-16z" fill="#865966" stroke="#734650" stroke-width="1.3"/>
      <path d="M811 95h54v9h-54z" fill="#e8cfab"/>
      <path d="M866 94l9-8v15l-6 7z" fill="#6f4c59"/>
      <path d="M819 72l6-6h53l-6 6z" fill="#a5a189"/>
      <path d="M819 72h53v15h-53q-4-7 0-15z" fill="#77816b" stroke="#616853" stroke-width="1.3"/>
      <path d="M824 75h43v8h-43z" fill="#ead6aa"/>
      <path d="M872 72l6-6v13l-6 8z" fill="#596853"/>
      <path d="M808 97h4m-4 5h4m12-24h4" stroke="#d4ae74" stroke-width="1.5" stroke-linecap="round"/>
    </g>` : ''

  return `<svg id="${key}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${key}-walnut" x2="0" y2="1">
        <stop stop-color="#b48669"/><stop offset=".24" stop-color="#96634f"/><stop offset="1" stop-color="#6a4339"/>
      </linearGradient>
      <linearGradient id="${key}-brass">
        <stop stop-color="#a6774e"/><stop offset=".23" stop-color="#e7c58e"/><stop offset=".58" stop-color="#b28a5a"/><stop offset=".83" stop-color="#e4be83"/><stop offset="1" stop-color="#936847"/>
      </linearGradient>
      <linearGradient id="${key}-niche" x2="0" y2="1">
        <stop stop-color="#78525a"/><stop offset=".22" stop-color="#a3787f"/><stop offset=".61" stop-color="#b88888"/><stop offset="1" stop-color="#96696d"/>
      </linearGradient>
      <radialGradient id="${key}-glow" cx=".41" cy="0" r=".76">
        <stop stop-color="#ffdfb4" stop-opacity=".48"/><stop offset="1" stop-color="#ffe0b3" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${key}-under-shelf" x2="0" y2="1">
        <stop stop-color="#39272b" stop-opacity=".55"/><stop offset="1" stop-color="#39272b" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="${key}-plaster" x2=".8" y2="1">
        <stop stop-color="#ddba9b"/><stop offset=".54" stop-color="#c89e86"/><stop offset="1" stop-color="#b9897a"/>
      </linearGradient>
      <linearGradient id="${key}-table" x1=".2" x2=".77" y2="1">
        <stop stop-color="#d6ae81"/><stop offset=".51" stop-color="#c4986f"/><stop offset="1" stop-color="#ad7956"/>
      </linearGradient>
      <linearGradient id="${key}-mat" x1=".16" x2=".78" y2="1">
        <stop stop-color="#cb9694"/><stop offset=".48" stop-color="#ba8384"/><stop offset="1" stop-color="#a36c73"/>
      </linearGradient>
      <linearGradient id="${key}-lamp" x2=".8" y2="1">
        <stop stop-color="#95987b"/><stop offset=".52" stop-color="#74795c"/><stop offset="1" stop-color="#4f5847"/>
      </linearGradient>
      <linearGradient id="${key}-pot">
        <stop stop-color="#f2d9af"/><stop offset=".65" stop-color="#d9b58e"/><stop offset="1" stop-color="#ae8469"/>
      </linearGradient>
      <radialGradient id="${key}-contact">
        <stop stop-color="#49302b" stop-opacity=".42"/><stop offset="1" stop-color="#49302b" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${key}-pool">
        <stop stop-color="#ffdfa1" stop-opacity=".53"/><stop offset="1" stop-color="#ffdfa1" stop-opacity="0"/>
      </radialGradient>
      <pattern id="${key}-weave" width="14" height="10" patternUnits="userSpaceOnUse">
        <path d="M1 2h4m3 5h4" stroke="#fee3c8" stroke-opacity=".17" stroke-linecap="round"/>
        <path d="M1 7h4m3-5h4" stroke="#754953" stroke-opacity=".13" stroke-linecap="round"/>
      </pattern>
      <path id="${key}-mat-shape" d="M278 383q8-5 20-5h402q15 0 22 6l82 159q6 11-12 14H207q-17-2-10-14z"/>
    </defs>

    <!-- The two long display niches share continuous shelves without uprights in the object rows. -->
    <path d="M0 0h1000v352H0z" fill="${paint('plaster')}"/>
    <path d="M0 0h1000v250H0z" fill="#553b38"/>
    <path d="M18 14h964v104H18zM18 126h964v115H18z" fill="${paint('niche')}"/>
    <path d="M19 15h962v96H19zM19 128h962v108H19z" fill="${paint('glow')}"/>
    <path d="M31 23h938v74H31zM31 134h938v88H31z" fill="none" stroke="#e6a99b" stroke-opacity=".36"/>
    <path d="M24 16h952m-952 114h952" stroke="#513438" stroke-opacity=".4" stroke-width="5"/>
    <path d="M47 16h906m-906 114h906" stroke="#f6ca9d" stroke-opacity=".42" stroke-width="2" stroke-linecap="round"/>
    ${shelf(115)}
    ${shelf(238)}
    ${display}
    <path d="M0 0h1000v13H0zM0 0h15v252H0zM985 0h15v252h-15z" fill="${paint('walnut')}" stroke="#6a4137"/>
    <path d="M6 4h988M7 8v240M993 8v240" stroke="#d3a17b" stroke-width="1.5" opacity=".66"/>
    <path d="M1 12h998M15 10v241m970-241v241" stroke="#573831" opacity=".8"/>
    <path d="M0 318h1000v23H0z" fill="#9c7063"/>
    <path d="M0 319h1000v4H0z" fill="#e0b197" opacity=".69"/>
    <path d="M0 336h1000v264H0z" fill="${paint('table')}"/>
    <path d="M0 335h1000v5H0z" fill="#805448"/>
    <path d="M0 341h1000" stroke="#f0c498" stroke-width="2" opacity=".67"/>
    <g fill="none" stroke-linecap="round">
      <path d="M-12 370q209 0 407 1t620-7M-10 410q139 4 285 0m438 4q157-2 303-8M-1 466q81-2 176-5m637 5q102 0 191-6M-10 522q126 4 206-6m608 4q105 4 209-1M0 568q236 5 458 1t552-5" stroke="#80513e" stroke-width="2.2" opacity=".22"/>
      <path d="M3 373q186 6 339 0m430 42 181-4M45 472q69 3 117-1m659 0q98 3 158-2M6 523q55 4 114 1M44 571q192 2 287 0m497 0 160-4" stroke="#ffe2ac" stroke-width="1.6" opacity=".32"/>
    </g>
    <ellipse cx="105" cy="418" rx="125" ry="82" fill="${paint('pool')}"/>

    <!-- Soft contact shadows and an outlined, stitched pad define the work surface. -->
    <ellipse cx="506" cy="546" rx="334" ry="31" fill="${paint('contact')}"/>
    <use href="#${key}-mat-shape" fill="#84515c" transform="translate(0 8)" stroke="#724c50" stroke-width="1.5"/>
    <use href="#${key}-mat-shape" fill="${paint('mat')}" stroke="#a56b72" stroke-width="1.6"/>
    <use href="#${key}-mat-shape" fill="${paint('weave')}"/>
    <path d="M287 392q5-5 15-5h393q11 0 17 5l75 147q4 8-8 9H219q-11-2-7-9z" fill="none" stroke="#804f5a" stroke-width="2.8" opacity=".49"/>
    <path d="M289 391q5-5 14-5h393q11 0 17 5l75 146q4 8-8 9H221q-11-2-7-9z" fill="none" stroke="#f3c9ac" stroke-width="1.6" stroke-dasharray="4 4" stroke-linecap="round"/>
    <path d="M207 550q-7-1-3-8l78-152m16-7h374" fill="none" stroke="#edbcb0" stroke-width="2.5" opacity=".49" stroke-linecap="round"/>
    <ellipse cx="500" cy="458" rx="88" ry="15" fill="${paint('contact')}" opacity=".68"/>

    <!-- Curved metal shade and a little ceramic pot echo the shop's floor ornaments. -->
    <g stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="64" cy="431" rx="49" ry="10" fill="${paint('contact')}"/>
      <path d="M29 418q34-16 68 0v8q-32 14-68 0z" fill="#626750" stroke="#4f5444" stroke-width="1.4"/>
      <ellipse cx="63" cy="418" rx="34" ry="9" fill="${paint('lamp')}" stroke="#69684d" stroke-width="1.4"/>
      <path d="M58 414v-62q0-36 33-38" fill="none" stroke="#4f5645" stroke-width="9"/>
      <path d="M56 412v-62q0-32 31-37" fill="none" stroke="#a2a283" stroke-width="3"/>
      <path d="M79 297l12-7 13 15-12 8z" fill="${paint('brass')}" stroke="#796145"/>
      <path d="M85 302q27-21 48 2l22 22q-19 17-45 21l-22-26q-4-8-3-19z" fill="${paint('lamp')}" stroke="#53604b" stroke-width="1.7"/>
      <path d="M91 308q20-17 40 0" fill="none" stroke="#b2ac83" stroke-width="2"/>
      <ellipse cx="132" cy="337" rx="26" ry="7" transform="rotate(-24 132 337)" fill="#f2d5a0" stroke="#62674c" stroke-width="2"/>
      <path d="M120 337q11-6 21-8" fill="none" stroke="#fff0c0" stroke-width="2" opacity=".81"/>
    </g>
    <g stroke-linecap="round" stroke-linejoin="round">
      <ellipse cx="948" cy="427" rx="44" ry="10" fill="${paint('contact')}"/>
      <path d="M946 382q7-35-9-66m13 62q7-29 28-54m-26 40q-15-28-40-36m39 30q-3-37 6-60" fill="none" stroke="#657252" stroke-width="2.2"/>
      <path d="M940 330q-29 0-31-19 23-4 31 19zM955 315q-9-24 4-36 13 22-4 36zM957 345q8-25 30-26-3 22-30 26zM948 352q-23 8-35-10 20-10 35 10zM951 371q16-20 32-14-7 18-32 14z" fill="#7f9165" stroke="#65734f" stroke-width="1.4"/>
      <path d="M938 328l-23-13m41-2 3-26m1 55 22-18m-37 27-24-6m34 23 22-8" stroke="#b0ad77" stroke-width="1.4"/>
      <path d="M929 381h39q-4 8 4 20c11 17-6 26-23 26s-32-8-23-26q7-13 3-20z" fill="${paint('pot')}" stroke="#a88167" stroke-width="1.6"/>
      <ellipse cx="949" cy="381" rx="20" ry="5" fill="#ae876b" stroke="#ead1a9" stroke-width="2.4"/>
      <path d="M932 403q16 8 35 0m-33 6q13 8 30 1" fill="none" stroke="#be8e7a" stroke-width="1.5" opacity=".7"/>
      <path d="M931 400q-6 9 0 15" fill="none" stroke="#f3d9ad" stroke-width="2" opacity=".86"/>
    </g>
    <path d="M0 587h1000v13H0z" fill="${paint('walnut')}"/>
    <path d="M0 587h1000" stroke="#efbf8c" stroke-width="2" opacity=".72"/>
  </svg>`
}
