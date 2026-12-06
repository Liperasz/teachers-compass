// versão de uma cor do logo (a colorida fica em public/favicon.svg)
export function Logo() {

  const arms = [0, 90, 180, 270];

  return (
    <svg viewBox="0 0 512 512" aria-hidden="true">
      <polygon
        points="166,36 346,36 476,166 476,346 346,476 166,476 36,346 36,166"
        fill="none"
        stroke="currentColor"
        strokeWidth="22"
        strokeLinejoin="round"
      />
      <g fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
        {arms.map((angle) => (
          <polyline key={angle} points="204,44 256,80 308,44" transform={`rotate(${angle} 256 256)`} />
        ))}
      </g>
      <circle cx="256" cy="256" r="154" fill="none" stroke="currentColor" strokeWidth="16" />
      <g fill="currentColor">
        <polygon points="396,256 324,242 324,270" />
        <polygon points="256,396 242,324 270,324" />
        <polygon points="116,256 188,242 188,270" />
      </g>
      {/* a flor-de-lis do norte vai no vermelho da caneta */}
      <g fill="var(--red)">
        <path d="M 256,118 C 266,136 270,154 262,170 L 250,170 C 242,154 246,136 256,118 Z" />
        <path d="M 262,168 C 270,152 284,148 286,158 C 288,165 280,171 272,168 C 276,163 275,158 270,160 C 266,162 264,167 263,172 Z" />
        <path d="M 250,168 C 242,152 228,148 226,158 C 224,165 232,171 240,168 C 236,163 237,158 242,160 C 246,162 248,167 249,172 Z" />
        <rect x="240" y="170" width="32" height="7" rx="3.5" />
      </g>
      <g stroke="currentColor" strokeLinecap="round">
        <line x1="256" y1="202" x2="256" y2="108" strokeWidth="16" transform="rotate(-42 256 256)" />
        <line x1="256" y1="202" x2="256" y2="108" strokeWidth="16" transform="rotate(82 256 256)" />
        <line x1="256" y1="202" x2="256" y2="108" strokeWidth="16" transform="rotate(198 256 256)" />
        <circle cx="256" cy="256" r="52" fill="none" strokeWidth="18" />
      </g>
      <circle cx="256" cy="256" r="18" fill="currentColor" />
    </svg>
  );
}
