import { ImageResponse } from "next/og";

// PNG app icons (Android install + iPad home screen), rendered once at build time
// from the same artwork as /icon.svg.
const SIZES: Record<string, number> = {
  "icon-192.png": 192,
  "icon-512.png": 512,
  "apple-touch-icon.png": 180,
};

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#047857"/><circle cx="256" cy="256" r="158" fill="#ecfdf5"/><circle cx="256" cy="256" r="158" fill="none" stroke="#6ee7b7" stroke-width="14"/><g fill="#047857"><circle cx="256" cy="130" r="11"/><circle cx="382" cy="256" r="11"/><circle cx="256" cy="382" r="11"/><circle cx="130" cy="256" r="11"/></g><path d="M184 262l50 50 96-110" fill="none" stroke="#047857" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const DATA_URI = `data:image/svg+xml;base64,${Buffer.from(SVG).toString("base64")}`;

export function generateStaticParams() {
  return Object.keys(SIZES).map((file) => ({ file }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const size = SIZES[file];
  if (!size) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#047857" }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={DATA_URI} width={size} height={size} />
      </div>
    ),
    { width: size, height: size },
  );
}
