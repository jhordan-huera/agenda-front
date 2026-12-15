import {
  Brain,
  Dumbbell,
  Droplet,
  Hand,
  Heart,
  Leaf,
  PawPrint,
  Scissors,
  Smile,
  Sparkles,
  Star,
  Stethoscope,
  Tooth,
  type AppIcon,
  type AppIconProps,
} from "@/components/icons";
import type { StampIcon as StampIconName } from "@/types";

const ICONS: Record<StampIconName, AppIcon> = {
  tooth: Tooth,
  brain: Brain,
  heart: Heart,
  leaf: Leaf,
  scissors: Scissors,
  sparkles: Sparkles,
  hand: Hand,
  droplet: Droplet,
  smile: Smile,
  star: Star,
  paw: PawPrint,
  stethoscope: Stethoscope,
  dumbbell: Dumbbell,
};

/** El sello de la tarjeta de fidelización (spec 052): el ícono que eligió el negocio. */
export function StampIcon({ icon, ...props }: { icon: StampIconName } & AppIconProps) {
  const Icon = ICONS[icon] ?? Star;
  return <Icon aria-hidden {...props} />;
}
