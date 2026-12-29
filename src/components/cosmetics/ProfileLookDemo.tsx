// Mini cartão de perfil para mostrar a moldura e o estilo do nome na loja,
// no passe e no Admin. O estilo do nome mostra também a lista e o ranking.
import { StyledName, type NameStyleDef } from "@/components/cosmetics/NameStyle";
import { ProfileFrameArt, ProfileFrameBase, type ProfileFrameDef } from "@/components/cosmetics/ProfileFrame";
import { ProfileAvatar } from "@/components/ProfileAvatar";
import { PROFILES, useCurrentProfile } from "@/lib/profile";

export function ProfileLookDemo({
  frame,
  nameStyle,
  sampleName,
}: {
  frame: ProfileFrameDef | null;
  nameStyle: NameStyleDef | null;
  /** Nome de teste (Admin); vazio usa o seu. */
  sampleName?: string;
}) {
  const me = useCurrentProfile() ?? PROFILES[0];
  const name = sampleName?.trim() || me.name;
  const tint = frame?.accent ?? nameStyle?.from ?? "#c4b5fd";
  const photo = (size: number) => <ProfileAvatar profileId={me.id} initial={me.initial} gradient={me.gradient} size={size} />;
  return (
    <div className={`flex w-full flex-col items-center gap-3 px-5 ${frame ? "py-10" : "py-5"}`}>
      <div className="relative w-full max-w-[280px] rounded-xl bg-[#17161b] text-left">
        <div className="h-[72px] rounded-t-xl" style={{ background: `color-mix(in oklab, ${tint} 34%, #17161b)` }} />
        {frame && <ProfileFrameArt frame={frame} className="z-[1]" />}
        <div className="relative z-[2] px-4 pb-4">
          <span className="-mt-8 block w-fit rounded-full border-4 border-[#17161b]">{photo(56)}</span>
          <p className="mt-2 break-words text-[24px] font-bold leading-tight text-white">
            <StyledName name={name} look={nameStyle} />
          </p>
          <p className="mt-1 text-[12px] text-white/50">{me.id}</p>
        </div>
        {frame && <ProfileFrameBase frame={frame} />}
      </div>
      {nameStyle && (
        <div className="w-full max-w-[280px] text-left">
          <p className="mb-1 text-[11px] text-white/50">Lista de amigos</p>
          <div className="flex items-center gap-2.5 rounded-lg bg-[#17161b] px-3 py-2">
            {photo(30)}
            <span className="min-w-0 truncate py-0.5 text-[14.5px] font-semibold text-white">
              <StyledName name={name} look={nameStyle} />
            </span>
          </div>
          <p className="mb-1 mt-2.5 text-[11px] text-white/50">Ranking</p>
          <div className="flex items-center gap-2 border-b border-white/[0.08] py-1.5">
            <span className="w-4 text-[11px] font-bold text-[#d7b879]">1</span>
            {photo(22)}
            <span className="min-w-0 truncate py-0.5 text-[10px] font-semibold text-white/80">
              <StyledName name={name} look={nameStyle} compact />
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
