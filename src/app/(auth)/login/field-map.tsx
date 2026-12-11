const parcels = [
  { points: "230,150 520,118 540,360 250,392", color: "#D4B46A", rows: true },
  { points: "530,110 700,100 716,300 548,312", color: "#B8C45C" },
  { points: "710,96 880,110 890,360 726,370", color: "#5EA592" },
  { points: "560,324 716,312 730,560 578,580", color: "#86B27A" },
  { points: "728,382 890,372 896,560 742,570", color: "#A09A90" },
];

const land = [
  { points: "0,0 220,0 205,170 0,190", fill: "#4B4636" },
  { points: "220,0 520,0 510,90 215,120", fill: "#3D4430" },
  { points: "520,0 900,0 900,110 530,96", fill: "#57503E" },
  { points: "0,190 205,170 222,470 0,490", fill: "#3F4732" },
  { points: "0,490 222,470 240,900 0,900", fill: "#4A4535" },
  { points: "700,420 900,400 900,900 720,900", fill: "#4C4737" },
  { points: "240,720 720,680 720,900 240,900", fill: "#3F4632" },
];

const selected = "258,404 548,372 566,620 276,650";
const river = "M-10 690 C 200 640 420 730 640 670 S 860 620 910 650";

export function FieldMap() {
  return (
    <div className="absolute inset-0 bg-[#2E2D24]">
      <svg
        viewBox="0 0 900 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        className="absolute inset-0 size-full"
      >
        <defs>
          <pattern id="rows" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)">
            <path d="M0 0V6" stroke="#ffffff" strokeOpacity=".07" />
          </pattern>
          <pattern id="grid" width="100" height="100" patternUnits="userSpaceOnUse">
            <path d="M100 0H0V100" fill="none" stroke="#ffffff" strokeOpacity=".05" />
          </pattern>
        </defs>
        <rect width="900" height="900" fill="#2E2D24" />
        {land.map(({ points, fill }) => (
          <polygon key={points} points={points} fill={fill} />
        ))}
        <rect width="900" height="900" fill="url(#grid)" />
        <path d={river} fill="none" stroke="#2D4352" strokeWidth="14" />
        <path d={river} fill="none" stroke="#35505F" strokeWidth="6" />
        <path d="M-10 60 L 910 20" stroke="#6B675C" strokeWidth="4" />
        {parcels.map(({ points, color, rows }) => (
          <g key={points}>
            <polygon points={points} fill={color} fillOpacity=".25" stroke={color} strokeWidth="1.5" />
            {rows && <polygon points={points} fill="url(#rows)" />}
          </g>
        ))}
        <polygon points={selected} fill="#5799D0" fillOpacity=".3" stroke="#F2F5F7" strokeWidth="2.5" />
        <polygon points={selected} fill="url(#rows)" />
        <g fill="#171D23" stroke="#F2F5F7" strokeWidth="2">
          {selected.split(" ").map((point) => {
            const [cx, cy] = point.split(",");
            return <circle key={point} cx={cx} cy={cy} r="4.5" />;
          })}
        </g>
        <text
          x="412"
          y="515"
          textAnchor="middle"
          fill="#F2F5F7"
          fontSize="15"
          fontWeight="600"
          paintOrder="stroke"
          stroke="#171D23"
          strokeWidth="3"
          strokeOpacity=".7"
          className="font-sans"
        >
          27.84 ha
        </text>
      </svg>

      <div className="absolute right-10 bottom-10 left-10 flex flex-wrap items-end gap-6">
        <div className="max-w-[460px] flex-[1_1_320px] rounded-[10px] border border-line bg-canvas/92 px-[22px] py-5">
          <p className="text-xl leading-[27px] font-semibold tracking-[-0.01em]">
            Every field, every pass, on one map.
          </p>
          <p className="mt-2 text-[13.5px] leading-5 text-ink-muted">
            Boundaries from APIA, operations on a timeline, documents and photos where the work happened.
          </p>
        </div>
        <div className="flex h-7 items-center rounded-md border border-line bg-canvas/92 px-2.5 font-mono text-[11px] text-ink-muted">
          46.0703° N  23.5821° E
        </div>
      </div>
    </div>
  );
}
