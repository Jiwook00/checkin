import type { AvatarBrows, AvatarCheeks, AvatarExtra } from "../types";

// 눈썹·볼·소품. 좌표계는 EmotionBlob과 같은 52×52 (눈 y=22, 코 y=30, 입 y=38).

const LX = 18;
const RX = 34;
const BY = 15;

export function Brows({ type, ink }: { type: AvatarBrows; ink: string }) {
  const line = (d: string) => (
    <path
      d={d}
      fill="none"
      stroke={ink}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  );
  switch (type) {
    case "none":
      return null;
    case "flat":
      return (
        <>
          {line(`M${LX - 3} ${BY} L${LX + 3} ${BY}`)}
          {line(`M${RX - 3} ${BY} L${RX + 3} ${BY}`)}
        </>
      );
    case "up":
      return (
        <>
          {line(`M${LX - 3} ${BY} Q${LX} ${BY - 3.5} ${LX + 3} ${BY - 0.5}`)}
          {line(`M${RX - 3} ${BY - 0.5} Q${RX} ${BY - 3.5} ${RX + 3} ${BY}`)}
        </>
      );
    case "angry":
      return (
        <>
          {line(`M${LX - 3} ${BY - 1.5} L${LX + 3} ${BY + 1.5}`)}
          {line(`M${RX - 3} ${BY + 1.5} L${RX + 3} ${BY - 1.5}`)}
        </>
      );
    case "worried":
      return (
        <>
          {line(`M${LX - 3} ${BY + 1.5} L${LX + 3} ${BY - 1.5}`)}
          {line(`M${RX - 3} ${BY - 1.5} L${RX + 3} ${BY + 1.5}`)}
        </>
      );
    case "thick":
      return (
        <>
          <rect
            x={LX - 3.5}
            y={BY - 1.5}
            width="7"
            height="3"
            rx="1.5"
            fill={ink}
          />
          <rect
            x={RX - 3.5}
            y={BY - 1.5}
            width="7"
            height="3"
            rx="1.5"
            fill={ink}
          />
        </>
      );
    case "dot":
      return (
        <>
          <ellipse cx={LX - 1} cy={BY} rx="2" ry="1.3" fill={ink} />
          <ellipse cx={RX + 1} cy={BY} rx="2" ry="1.3" fill={ink} />
        </>
      );
  }
}

export function Cheeks({
  type,
  ink,
  blush,
}: {
  type: AvatarCheeks;
  ink: string;
  blush: string;
}) {
  const sides = [11.5, 40.5];
  const cy = 29;
  switch (type) {
    case "none":
      return null;
    case "blush":
      return (
        <>
          {sides.map((cx) => (
            <ellipse
              key={cx}
              cx={cx}
              cy={cy}
              rx="3.6"
              ry="2.2"
              fill={blush}
              opacity="0.65"
            />
          ))}
        </>
      );
    case "lines":
      return (
        <>
          {sides.map((cx) => (
            <path
              key={cx}
              d={`M${cx - 3} ${cy + 1.3} L${cx - 1.8} ${cy - 1.3} M${cx - 0.6} ${cy + 1.3} L${cx + 0.6} ${cy - 1.3} M${cx + 1.8} ${cy + 1.3} L${cx + 3} ${cy - 1.3}`}
              stroke={blush}
              strokeWidth="1.1"
              strokeLinecap="round"
            />
          ))}
        </>
      );
    case "freckles":
      return (
        <>
          {sides.map((cx) => (
            <g key={cx} fill={ink} opacity="0.45">
              <circle cx={cx - 1.8} cy={cy - 0.8} r="0.7" />
              <circle cx={cx + 0.4} cy={cy + 0.6} r="0.7" />
              <circle cx={cx + 2} cy={cy - 1} r="0.7" />
            </g>
          ))}
        </>
      );
    case "ring":
      return (
        <>
          {sides.map((cx) => (
            <circle
              key={cx}
              cx={cx}
              cy={cy}
              r="2.6"
              fill="none"
              stroke={blush}
              strokeWidth="1.2"
            />
          ))}
        </>
      );
  }
}

function star(cx: number, cy: number, r: number) {
  return `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r}Z`;
}

// 얼굴 위(눈·입보다 앞)에 그리는 소품. 비니는 모양 안에 잘라 그려야 해서 따로 둔다.
export function Extra({ type, ink }: { type: AvatarExtra; ink: string }) {
  switch (type) {
    case "none":
    case "beanie":
      return null;
    case "sprout":
      return (
        <g>
          <path
            d="M26 7 Q25.5 4 26 1.5"
            fill="none"
            stroke="var(--color-face-stem)"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M26 2 C22.5 -2 17 -0.5 18 2.8 C21 4.6 24 4 26 2Z"
            fill="var(--color-face-leaf)"
          />
          <path
            d="M26 1.6 C29 -2.8 35 -1.8 34 1.6 C31 3.6 28 3.5 26 1.6Z"
            fill="var(--color-face-leaf)"
          />
        </g>
      );
    case "tuft": {
      // 얼굴 밖으로 나가는 선은 어두운 배너에서도 보이게 흰 선을 먼저 깐다
      const d = "M24.5 6 C23.5 1 28 -1.5 30.5 1 C32 3 29.5 5 28 3.4";
      return (
        <g fill="none" strokeLinecap="round">
          <path d={d} stroke="var(--color-paper-white)" strokeWidth="3.4" />
          <path d={d} stroke="var(--color-face-ink)" strokeWidth="1.6" />
        </g>
      );
    }
    case "flower": {
      const cx = 39;
      const cy = 8;
      return (
        <g>
          {[0, 72, 144, 216, 288].map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={cx + Math.cos(rad) * 2.8}
                cy={cy + Math.sin(rad) * 2.8}
                r="2.4"
                fill="var(--color-paper-white)"
                stroke="var(--color-face-ink)"
                strokeOpacity="0.35"
                strokeWidth="0.5"
              />
            );
          })}
          <circle cx={cx} cy={cy} r="1.8" fill="var(--color-face-pollen)" />
        </g>
      );
    }
    case "glasses":
      return (
        <g fill="none" stroke={ink} strokeWidth="1.4" strokeLinecap="round">
          <circle
            cx={LX}
            cy="22"
            r="5"
            fill="var(--color-paper-white)"
            fillOpacity="0.18"
          />
          <circle
            cx={RX}
            cy="22"
            r="5"
            fill="var(--color-paper-white)"
            fillOpacity="0.18"
          />
          <path d="M23 21.5 Q26 19.8 29 21.5" />
          <path d="M13 21 L6 19.5 M39 21 L46 19.5" />
        </g>
      );
    case "bandage":
      return (
        <g transform="rotate(-25 36 11)">
          <rect
            x="30.5"
            y="9"
            width="11"
            height="4.2"
            rx="2.1"
            fill="var(--color-face-bandage)"
            stroke="var(--color-face-ink)"
            strokeOpacity="0.5"
            strokeWidth="0.5"
          />
          <rect
            x="34.4"
            y="9.6"
            width="3.2"
            height="3"
            fill="var(--color-face-bandage-pad)"
          />
        </g>
      );
    case "sweat":
      return (
        <path
          d="M43 8.5 C44.6 11.6 46.2 13.4 46.2 15.2 A3.2 3.2 0 0 1 39.8 15.2 C39.8 13.4 41.4 11.6 43 8.5Z"
          fill="var(--color-face-sweat)"
          stroke="var(--color-paper-white)"
          strokeWidth="0.8"
        />
      );
    case "vein": {
      // 붉은 얼굴에서도 보이게 흰 선을 먼저 깐다
      const d =
        "M37 6.8 Q38.6 8.6 36.6 9.4 M43 6.8 Q41.4 8.6 43.4 9.4 M37 13.2 Q38.6 11.4 36.6 10.6 M43 13.2 Q41.4 11.4 43.4 10.6";
      return (
        <g fill="none" strokeLinecap="round">
          <path d={d} stroke="var(--color-paper-white)" strokeWidth="3" />
          <path d={d} stroke="var(--color-face-vein)" strokeWidth="1.5" />
        </g>
      );
    }
    case "sparkle":
      return (
        <g
          fill="var(--color-paper-white)"
          stroke="var(--color-face-ink)"
          strokeWidth="0.7"
          strokeLinejoin="round"
        >
          <path d={star(44, 8, 4)} />
          <path d={star(8, 11, 2.6)} />
          <path d={star(47, 38, 2)} />
        </g>
      );
    case "zzz":
      return (
        <g
          fill="var(--color-face-ink)"
          stroke="var(--color-paper-white)"
          strokeWidth="1.8"
          paintOrder="stroke"
          fontWeight="800"
          fontFamily="sans-serif"
        >
          <text x="38" y="11" fontSize="7">
            z
          </text>
          <text x="43" y="5.5" fontSize="5.5">
            z
          </text>
          <text x="47" y="1.5" fontSize="4.2">
            z
          </text>
        </g>
      );
    case "heart":
      return (
        <path
          d="M42 13.5 C35.5 9.5 37.5 4 42 6.8 C46.5 4 48.5 9.5 42 13.5Z"
          fill="var(--color-emo-red)"
          stroke="var(--color-paper-white)"
          strokeWidth="0.9"
        />
      );
  }
}

export function Beanie({ clipId, dark }: { clipId: string; dark: boolean }) {
  // 어두운 얼굴에는 겨자색 — 흰 바탕과 얼굴 양쪽에서 보여야 한다
  const knit = dark ? "var(--color-face-pollen)" : "var(--color-face-knit)";
  const band = dark
    ? "var(--color-face-knit-band-warm)"
    : "var(--color-face-knit-band)";
  return (
    <>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="52" height="13" fill={knit} />
        <rect x="0" y="10.5" width="52" height="4" fill={band} />
        {[10, 16, 22, 28, 34, 40].map((x) => (
          <path
            key={x}
            d={`M${x} 11 L${x} 14.5`}
            stroke={knit}
            strokeWidth="0.8"
            opacity="0.5"
          />
        ))}
      </g>
      <circle cx="26" cy="3" r="3.4" fill={knit} />
    </>
  );
}
