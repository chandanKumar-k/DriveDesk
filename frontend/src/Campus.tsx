// Layered vector illustration. Repeated architectural features share one geometry.
function Tree({
  x,
  y,
  scale = 1,
  orange = false,
}: {
  x: number;
  y: number;
  scale?: number;
  orange?: boolean;
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M0 -22C-42 -22 -42 -49 -32 -64 Q-39 -81 -24 -90 Q-21 -114 1 -112 Q23 -114 26 -89 Q39 -79 33 -63 Q46 -40 23 -27 Q17 -20 0 -22Z"
        fill={orange ? "#ff7846" : "#28302c"}
        stroke="#232826"
        strokeWidth="1.4"
      />
      <path
        d="M0 0L0 -84M0 -41L-19 -62M0 -53L19 -74M0 -70L-10 -80"
        fill="none"
        stroke={orange ? "#282621" : "#f5efe1"}
        strokeWidth="1.8"
      />
      <path d="M0 -22V0" stroke="#222522" strokeWidth="4" />
    </g>
  );
}
const row = (n: number) => Array.from({ length: n }, (_, i) => i);
export default function Campus() {
  return (
    <svg
      viewBox="0 0 661 466"
      aria-hidden="true"
      className="campus"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <pattern id="hatch" patternUnits="userSpaceOnUse" width="4" height="4">
          <path d="M0 4L4 0" stroke="#454640" strokeWidth=".6" />
        </pattern>
        <pattern
          id="grain"
          width="3.5"
          height="3.5"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r=".55" fill="#441700" opacity=".35" />
        </pattern>
        <g id="pane" fill="#2a2b26" stroke="#242622" strokeWidth="1">
          <rect width="12" height="26" />
          <path d="M6 0V26M0 9H12M0 18H12" stroke="#ebe5d9" />
          <path d="M-2 28H14" />
        </g>
        <g id="arch">
          <path d="M0 48V14a14 14 0 0 1 28 0V48Z" fill="#242824" />
          <path
            d="M-2 48V14a16 16 0 1 1 32 0V48M-3 15H4M24 15h7"
            stroke="#262820"
            strokeWidth="1.4"
          />
          <path
            d="M5 47V17A10 10 0 0 1 15 7"
            stroke="#f6ecda"
            strokeWidth="1"
          />
        </g>
      </defs>
      <circle cx="418" cy="220" r="176" fill="#ff6d36" />
      <circle cx="418" cy="220" r="176" fill="url(#grain)" opacity=".6" />
      <path
        d="M37 191H123Q130 174 147 179Q157 140 187 163Q213 157 217 178Q238 174 243 191H287M459 141H503Q510 125 523 131Q539 93 563 123Q589 117 593 141H626"
        fill="var(--paper)"
        stroke="var(--ink)"
        strokeWidth="1.4"
      />
      <path
        d="M134 197h82M189 204h59M483 148h79M569 148h32"
        stroke="var(--ink)"
      />
      <path
        d="M13 139C36 72 142 96 110 141C90 168 53 121 131 90S211 108 279 39"
        stroke="var(--ink)"
        strokeWidth="2"
        strokeDasharray="6 7"
      />
      <g stroke="var(--ink)" strokeWidth="2">
        <path d="M242 31L318 12L282 67L275 45Z" fill="var(--paper)" />
        <path d="M318 12L275 45L263 62L265 40Z" fill="#f85d27" />
        <path d="M263 62L279 54" />
      </g>
      <path
        d="M474 84q10 -6 20 5q4 -12 17 -14m-46 -10q8 -3 13 3q3 -8 10 -10M203 127q8 -4 14 4q0 -8 11 -12"
        stroke="var(--ink)"
        strokeWidth="2"
      />
      <g stroke="#252824" strokeWidth="1.7" fill="#fff8e9">
        <path d="M100 343V255L311 209L564 247V353Z" fill="#d6d1bf" />
        <g transform="translate(100,260) skewY(-10)">
          <path d="M-8 9L24 -20H226V100H0V9Z" fill="#fbf3df" />
          <path d="M-8 9L21 -17V-23H208V9Z" fill="#252824" />
          <path d="M-8 8H220V14H-8ZM-5 53H218V57H-5Z" />
          {row(6).map((i) => (
            <g key={i} transform={`translate(${9 + i * 33} 20)`}>
              <use href="#pane" />
              <use href="#pane" x="15" />
              <use href="#arch" y="46" />
            </g>
          ))}
        </g>
        <g transform="translate(348,205) skewY(10)">
          <path d="M0 6H225V124H0Z" />
          <path d="M-4 10V-18H189L231 10Z" fill="#242721" />
          <path d="M0 10H232V16H0ZM0 58H226V63H0Z" />
          {row(6).map((i) => (
            <g key={i} transform={`translate(${14 + i * 35} 24)`}>
              <use href="#pane" />
              <use href="#pane" x="15" />
              <use href="#arch" y="47" />
            </g>
          ))}
        </g>
        <path d="M306 128L351 113L389 130V241L305 236Z" />
        <path d="M351 113L389 130V241L352 236Z" fill="#d2ccba" />
        <path d="M351 113L389 130V241L352 236Z" fill="url(#hatch)" />
        <path d="M303 137L350 124L392 138V145L351 132L303 143Z" />
        <path d="M300 120L351 62L396 121L351 110Z" fill="#252824" />
        <path
          d="M349 70L340 108M354 71L368 110M344 78L319 113"
          stroke="#fff5e4"
          strokeWidth="1"
        />
        <path d="M299 120L351 107L396 121V128L351 115L299 127Z" />
        <path d="M351 65V16" strokeWidth="2.8" />
        <path
          d="M352 18C371 8 384 34 411 17L403 33L411 43C383 59 368 30 352 44Z"
          fill="#f95720"
        />
        <circle cx="351" cy="14" r="3" fill="#23241e" />
        <circle cx="329" cy="162" r="16" />
        <circle cx="329" cy="162" r="13" strokeWidth="1" />
        <path d="M329 152V162L337 166" strokeWidth="2.6" />
        <path d="M304 188L352 179L391 189V194L351 186L304 194Z" />
        <g transform="translate(361 141) skewY(14)">
          <use href="#pane" />
          <use href="#pane" x="15" />
        </g>
        <use href="#pane" x="314" y="200" />
        <use href="#pane" x="333" y="197" />
        <path d="M205 258L313 191L430 250V361H205Z" fill="#fff7e4" />
        <path d="M376 250L436 266V361L376 355Z" fill="url(#hatch)" />
        <path d="M217 258H369V353H217Z" fill="#d8d2bf" />
        {row(4).map((i) => (
          <use href="#arch" x={224 + i * 36} y="284" key={i} />
        ))}
        {row(6).map((i) => (
          <g key={i} transform={`translate(${211 + i * 30} 263)`}>
            <path d="M0 0H14L13 73H1Z" />
            <path d="M-3 0H17V8H-3ZM-2 72H17V78H-2Z" />
            <path d="M4 11L4 68M9 11L9 68" strokeWidth=".8" />
          </g>
        ))}
        <path
          d="M194 245L295 183L396 244L443 258L344 197L295 183Z"
          fill="#252824"
        />
        <path d="M194 246L295 181L397 246V256H194Z" />
        <path d="M212 240L295 192L378 240Z" fill="#efe6d2" />
        <circle cx="295" cy="219" r="12" fill="#ff6931" />
        <path d="M194 251H396V263H194ZM395 247L444 258V269L395 263Z" />
        {row(5).map((i) => (
          <rect
            key={i}
            x={205 - i * 5}
            y={341 + i * 5}
            width={179 + i * 10}
            height="5"
          />
        ))}
        <path d="M70 366H610L630 374H43Z" fill="#e2decd" />
      </g>
      <Tree x={84} y={365} scale={1.19} />
      <Tree x={143} y={365} scale={0.88} orange />
      <Tree x={557} y={366} scale={1.43} />
      <Tree x={606} y={368} scale={0.83} orange />
      <path
        d="M24 375H642M73 388H244M205 399H321M384 385H565M113 421H473M424 406H628M251 444H356"
        stroke="var(--ink)"
        strokeWidth="1.3"
      />
      <path
        d="M176 443H310L253 435H178ZM344 433H524L490 425H356Z"
        fill="url(#hatch)"
      />
      <g stroke="#1c211e" strokeWidth="2.1" fill="#fff3d9">
        <g transform="translate(419 271)">
          <path d="M18 87L13 117L-8 145L0 151L32 125L44 90Z" fill="#292c29" />
          <path d="M27 88L45 125L48 154H61L61 117L50 78Z" fill="#292c29" />
          <path d="M-8 143L-18 149L-2 166Q1 164 -2 156L1 151ZM48 152V163H73Q76 158 60 153Z" />
          <path
            d="M13 31Q4 40 4 72L16 90H54L48 43Q45 26 35 26Z"
            fill="#ff602a"
          />
          <path d="M18 11L19 31Q37 41 36 26L36 22Q47 27 46 6L26 1Z" />
          <path
            d="M35 10Q50 14 47 0Q51 -8 37 -8Q29 -17 18 -8Q8 -4 15 10Q5 14 14 22L23 24L29 12L33 13Z"
            fill="#232824"
          />
          <path
            d="M14 44Q13 31 28 32Q36 32 39 54"
            fill="none"
            strokeWidth="4"
          />
          <path
            d="M12 39Q-4 37 -6 58L-9 79Q-10 89 14 85L19 50Q17 42 12 39Z"
            fill="#2c312f"
          />
          <path
            d="M-4 55L9 56L6 75H-6M-3 60H8"
            stroke="#f9eeda"
            strokeWidth="1"
          />
          <path d="M37 43L41 69L63 80L59 88L29 76L24 56" fill="#ff602a" />
          <path d="M62 80Q80 84 70 91L59 88Z" />
        </g>
        <g transform="translate(372 298)">
          <path d="M1 73L-1 110L-19 139L-10 145L15 116L25 74Z" fill="#f96b34" />
          <path d="M17 75L26 117L40 143L52 140L43 109L40 72Z" fill="#fa6932" />
          <path
            d="M-18 137L-26 145L-5 158L-4 153L-11 143ZM40 142L43 151L65 147Q65 141 51 139Z"
            fill="#252822"
          />
          <path d="M7 25Q-11 27 -9 47L-3 79Q12 89 42 78L34 37Q32 25 24 24Z" />
          <path d="M14 13V26L27 32L24 19Q39 25 33 2L15 -4Z" />
          <path
            d="M28 -4Q19 -14 6 -4Q2 -13 -11 -6Q-27 -3 -22 16Q-12 36 -5 9L3 1Q-5 16 12 24L20 19L19 11L23 11L25 4L37 5Q37 -4 28 -4Z"
            fill="#272c26"
          />
          <path d="M4 46Q3 24 19 28L29 49" strokeWidth="4" />
          <rect x="-13" y="41" width="27" height="38" rx="9" fill="#ec5526" />
          <path d="M-11 56H9V71H-11Z" />
          <path d="M24 42L29 63L48 70L51 63L40 55L36 44" />
          <path d="M47 63L53 53L57 56L51 67Z" fill="#161b16" />
        </g>
      </g>
    </svg>
  );
}
