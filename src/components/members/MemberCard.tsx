import { useEffect, useState } from "react";
import { Pencil, Trash2, ArrowLeft, ArrowRight } from "lucide-react";
import { IconButton } from "@/components/committee/parts";
import {
  countryName,
  flagOf,
  hasPhoto,
  initialsOf,
  resolveMemberPhoto,
  type Member,
} from "@/lib/members";

function MemberPhoto({ member }: { member: Member }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    resolveMemberPhoto(member.photo_url).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [member.photo_url]);

  const contain = member.photo_fit === "contain";
  return (
    <span className="cm-person-photo" data-whole={contain || undefined}>
      {url ? (
        <img src={url} alt={member.name_en || member.name_ar} loading="lazy" />
      ) : (
        <b aria-hidden="true">{initialsOf(member.name_en || member.name_ar)}</b>
      )}
    </span>
  );
}

export function MemberCard({
  member,
  ar,
  canManage,
  onEdit,
  onDelete,
  onMove,
}: {
  member: Member;
  ar: boolean;
  canManage?: boolean;
  onEdit?: () => void;
  onDelete?: () => void;
  onMove?: (dir: -1 | 1) => void;
}) {
  const name = (ar ? member.name_ar : member.name_en) || member.name_en || member.name_ar;
  const desc = (ar ? member.description_ar : member.description_en) || "";
  const photo = hasPhoto(member);

  return (
    <article className="cm-person">
      {photo && <MemberPhoto member={member} />}
      <h3>
        {name}
        {member.is_golden && (
          <span className="cm-tag" data-color="amber">
            Golden
          </span>
        )}
      </h3>
      <p className="cm-person-facts">
        <img
          src={`https://flagcdn.com/w40/${(member.country_code || "jo").toLowerCase()}.png`}
          alt=""
          aria-hidden
          loading="lazy"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).replaceWith(
              Object.assign(document.createElement("span"), {
                textContent: flagOf(member.country_code),
              }),
            );
          }}
        />
        {[countryName(member.country_code, member.country_label, ar), member.year_label]
          .filter(Boolean)
          .join(", ")}
      </p>
      {member.role_label && <span className="cm-tag">{member.role_label}</span>}
      {desc && <p>{desc}</p>}

      {canManage && (
        <div className="cm-row">
          {onMove && (
            <>
              <IconButton icon={ArrowLeft} label="Move earlier" onClick={() => onMove(-1)} />
              <IconButton icon={ArrowRight} label="Move later" onClick={() => onMove(1)} />
            </>
          )}
          {onEdit && <IconButton icon={Pencil} label="Edit member" onClick={onEdit} />}
          {onDelete && <IconButton icon={Trash2} label="Delete member" danger onClick={onDelete} />}
        </div>
      )}
    </article>
  );
}
