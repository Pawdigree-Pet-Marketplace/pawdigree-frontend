import SkeletonBlock from "../common/SkeletonBlock";
import SkeletonText from "../common/SkeletonText";
import "./PetSkeletonCard.css";

export default function PetSkeletonCard() {
  return (
    <div className="pet-catalogue-card">
      <article
        className="dashboard-pet-card pet-catalogue-skeleton-card"
        aria-hidden="true"
      >
        <div className="dashboard-pet-image-placeholder pet-catalogue-skeleton-card__media">
          <SkeletonBlock
            className="pet-catalogue-skeleton-card__image"
            width="100%"
            height="100%"
            variant="rectangular"
          />
        </div>

        <div className="dashboard-pet-card-content">
          <SkeletonBlock
            className="pet-catalogue-skeleton-card__type"
            width="6rem"
            height="1.4rem"
            variant="pill"
          />
          <SkeletonText
            className="pet-catalogue-skeleton-card__name"
            lines={2}
            lineWidths={["88%", "58%"]}
            height="1rem"
            gap="0.35rem"
          />
          <SkeletonText
            className="pet-catalogue-skeleton-card__detail"
            width="82%"
            height="0.75rem"
          />
          <SkeletonText
            className="pet-catalogue-skeleton-card__detail"
            width="61%"
            height="0.75rem"
          />
          <SkeletonText
            className="pet-catalogue-skeleton-card__price"
            width="54%"
            height="0.9rem"
          />
        </div>
      </article>
    </div>
  );
}
