import SkeletonBlock from "../common/SkeletonBlock";
import SkeletonCircle from "../common/SkeletonCircle";
import SkeletonText from "../common/SkeletonText";
import "./MerchSkeletonCard.css";

interface MerchSkeletonCardProps {
  showCategoryChip?: boolean;
}

export default function MerchSkeletonCard({
  showCategoryChip = true,
}: MerchSkeletonCardProps) {
  return (
    <div className="merch-skeleton-card" aria-hidden="true">
      <div className="merch-skeleton-card__media">
        <SkeletonBlock
          className="merch-skeleton-card__image"
          width="100%"
          height="100%"
          variant="rectangular"
        />
        {showCategoryChip && (
          <SkeletonBlock
            className="merch-skeleton-card__category"
            width="5.5rem"
            height="1.5rem"
            variant="pill"
          />
        )}
        <SkeletonCircle
          className="merch-skeleton-card__favourite"
          size={38}
        />
      </div>

      <div className="merch-skeleton-card__body">
        <SkeletonText
          className="merch-skeleton-card__title"
          lines={2}
          lineWidths={["100%", "72%"]}
          height="0.9rem"
          gap="0.4rem"
        />

        <div className="merch-skeleton-card__price">
          <SkeletonText width="36%" height="0.6rem" />
          <SkeletonText width="68%" height="1rem" />
        </div>

        <SkeletonText
          className="merch-skeleton-card__stock"
          width="44%"
          height="0.75rem"
        />

        <div className="merch-skeleton-card__vendor">
          <SkeletonCircle size={13} />
          <SkeletonText width="72%" height="0.75rem" />
        </div>

        <div className="merch-skeleton-card__actions">
          <div className="merch-skeleton-card__action">
            <SkeletonBlock
              className="merch-skeleton-card__action-shape"
              width="100%"
              variant="pill"
            />
          </div>
          <div className="merch-skeleton-card__action">
            <SkeletonBlock
              className="merch-skeleton-card__action-shape"
              width="100%"
              variant="pill"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
