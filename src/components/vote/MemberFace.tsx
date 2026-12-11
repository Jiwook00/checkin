import { useState } from "react";
import EmotionBlob from "../EmotionBlob";
import type { MemberFaceLook } from "../../lib/vote-faces";

interface MemberFaceProps extends MemberFaceLook {
  name: string;
  size: number;
  className?: string;
}

// 일정 화면의 얼굴 하나: 프로필 사진이 있으면 사진, 없거나 못 불러오면 감정 얼굴
export default function MemberFace({
  avatar,
  avatarUrl,
  name,
  size,
  className = "",
}: MemberFaceProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (avatarUrl && failedUrl !== avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        width={size}
        height={size}
        className={`rounded-full object-cover ring-2 ring-paper-card ${className}`}
        onError={() => setFailedUrl(avatarUrl)}
      />
    );
  }
  return (
    <EmotionBlob avatar={avatar} size={size} outline className={className} />
  );
}
