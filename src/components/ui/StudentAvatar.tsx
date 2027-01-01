import AppImage from "./AppImage";
import { getInitials } from "@/lib/utils/sportIcon";

export type StudentAvatarProps = {
  initials?: string;
  name?: string;
  photoURL?: string | null;
  size?: "small" | "medium" | "large";
  className?: string;
};

const SIZE_PX = {
  small: 32,
  medium: 44,
  large: 80,
};

export default function StudentAvatar({
  initials,
  name,
  photoURL,
  size = "medium",
  className = "",
}: StudentAvatarProps) {
  const sizeClasses = {
    small: "h-8 w-8 text-xs",
    medium: "h-11 w-11 text-xs",
    large: "h-20 w-20 text-xl font-extrabold",
  };

  const displayInitials = initials ?? getInitials(name ?? "");
  const px = SIZE_PX[size];

  return (
    <span
      className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-full border border-primary-200/80 bg-primary-50 font-bold text-primary-700 select-none dark:border-primary-900/60 dark:bg-primary-950/60 dark:text-primary-300 ${sizeClasses[size]} ${className}`}
    >
      {photoURL ? (
        <AppImage
          src={photoURL}
          alt={name || "Student avatar"}
          width={px}
          height={px}
          cloudinary={{ width: px * 2, height: px * 2, crop: "fill" }}
          className="h-full w-full rounded-full object-cover"
        />
      ) : (
        displayInitials
      )}
    </span>
  );
}

export { StudentAvatar };
