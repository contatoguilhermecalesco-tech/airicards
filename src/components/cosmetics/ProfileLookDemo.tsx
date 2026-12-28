// Mini cartão de perfil para mostrar a moldura e o estilo do nome na loja,
// no passe e no Admin.
import { StyledName, type NameStyleDef } from "@/components/cosmetics/NameStyle";
import { ProfileFrameArt, type ProfileFrameDef } from "@/components/cosmetics/ProfileFrame";
import { useCurrentProfile } from "@/lib/profile";

export function ProfileLookDemo({ frame, nameStyle }: { frame: ProfileFrameDef | null; nameStyle: NameStyleDef | null }) {
  const name = useCurrentProfile()?.name ?? "Airi";
  const tint = frame?.accent ?? nameStyle?.from ?? "#c4b5fd";
  return (
    <div className="flex w-full justify-center px-6 py-10">
      <div className="relative w-full max-w-[260px] rounded-xl bg-[#17161b] text-left">
        <div className="h-[84px] rounded-t-xl" style={{ background: `color-mix(in oklab, ${tint} 42%, #17161b)` }} />
        {frame && <ProfileFrameArt frame={frame} className="z-[1]" />}
        <div className="relative z-[2] px-4 pb-5">
          <span className="-mt-8 grid h-16 w-16 place-items-center rounded-full border-4 border-[#17161b] bg-[linear-gradient(135deg,#6d5bd0,#2a2350)] text-[24px] font-bold text-white/85">
            {name.charAt(0)}
          </span>
          <p className="mt-2 truncate text-[22px] font-bold leading-tight text-white">
            <StyledName name={name} look={nameStyle} />
          </p>
          <p className="mt-1 text-[12px] text-white/50">{name.toLowerCase()}</p>
        </div>
      </div>
    </div>
  );
}
