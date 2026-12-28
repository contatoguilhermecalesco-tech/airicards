// Nome de um perfil com o Estilo do nome que ele equipou (ranking, duelo...).
import { StyledName, nameStyleByKey } from "@/components/cosmetics/NameStyle";
import { useCosmeticRegistryVersion } from "@/lib/cosmetic-registry";
import { useProfileNameStyle } from "@/lib/profile-avatars";

export function ProfileName({ profileId, name, compact }: { profileId: string; name: string; compact?: boolean }) {
  useCosmeticRegistryVersion();
  return <StyledName name={name} look={nameStyleByKey(useProfileNameStyle(profileId))} compact={compact} />;
}
