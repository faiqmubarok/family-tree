import Image from "next/image"

export function Brand({ responsive = false }: { responsive?: boolean }) {
  return <picture className="brand">
    {responsive && <source media="(max-width: 970px)" srcSet="/brand-mark.png" width={174} height={121} />}
    <Image src="/brand.png" alt="Satu Keluarga" width={672} height={200} loading="eager" unoptimized />
  </picture>
}
