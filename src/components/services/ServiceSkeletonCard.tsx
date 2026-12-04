import SkeletonBlock from "../common/SkeletonBlock";
import SkeletonCircle from "../common/SkeletonCircle";
import SkeletonText from "../common/SkeletonText";
import "./ServiceSkeletonCard.css";

export default function ServiceSkeletonCard() {
  return (
    <article className="services-skeleton-card" aria-hidden="true">
      <div className="services-skeleton-card__image">
        <SkeletonBlock
          className="services-skeleton-card__image-fill"
          width="100%"
          height="100%"
          variant="rectangular"
        />
        <SkeletonBlock
          className="services-skeleton-card__availability"
          width="6.5rem"
          height="1.5rem"
          variant="pill"
        />
      </div>

      <div className="services-skeleton-card__content">
        <SkeletonText
          className="services-skeleton-card__category"
          width="44%"
          height="0.7rem"
        />
        <SkeletonText
          className="services-skeleton-card__title"
          lines={2}
          lineWidths={["94%", "68%"]}
          height="0.9rem"
          gap="0.4rem"
        />
        <SkeletonText
          className="services-skeleton-card__description"
          lines={2}
          lineWidths={["100%", "88%"]}
          height="0.7rem"
          gap="0.8rem"
        />

        <div className="services-skeleton-card__business">
          <SkeletonCircle size={16} />
          <SkeletonText
            className="services-skeleton-card__business-name"
            width="76%"
            height="0.75rem"
          />
        </div>

        <div className="services-skeleton-card__meta">
          <div className="services-skeleton-card__meta-item">
            <SkeletonCircle size={15} />
            <SkeletonText
              className="services-skeleton-card__meta-label"
              width="72%"
              height="0.7rem"
            />
          </div>
          <div className="services-skeleton-card__meta-item">
            <SkeletonCircle size={15} />
            <SkeletonText
              className="services-skeleton-card__meta-label"
              width="68%"
              height="0.7rem"
            />
          </div>
        </div>

        <div className="services-skeleton-card__rating">
          <SkeletonCircle size={15} />
          <SkeletonText
            className="services-skeleton-card__rating-count"
            width="2rem"
            height="0.7rem"
          />
          <SkeletonText
            className="services-skeleton-card__rating-reviews"
            width="38%"
            height="0.7rem"
          />
        </div>

        <div className="services-skeleton-card__footer">
          <SkeletonText
            className="services-skeleton-card__price"
            width="78%"
            height="1rem"
          />
          <div className="services-skeleton-card__view">
            <SkeletonBlock
              className="services-skeleton-card__view-shape"
              width="100%"
              height="100%"
              variant="pill"
            />
          </div>
        </div>
      </div>
    </article>
  );
}
