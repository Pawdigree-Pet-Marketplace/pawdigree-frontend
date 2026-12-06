import type { Product } from "../../data/merchandise";
import MerchCard from "./MerchCard";
import MerchSkeletonCard from "./MerchSkeletonCard";
import "./MerchGrid.css";

interface MerchGridProps {
  products: Product[];
  loading?: boolean;
  skeletonCount?: number;
  favouriteIds?: number[];
  onToggleFavourite?: (id: number) => void | Promise<void>;
}

export default function MerchGrid({
  products,
  loading = false,
  skeletonCount = 8,
  favouriteIds = [],
  onToggleFavourite,
}: MerchGridProps) {
  if (loading) {
    return (
      <div className="merch-grid" role="status" aria-label="Loading products">
        {Array.from({ length: skeletonCount }, (_, i) => (
          <MerchSkeletonCard key={i} />
        ))}
      </div>
    );
  }

  return (
    <div className="merch-grid">
      {products.map((product, i) => (
        <MerchCard key={product.id} product={product} index={i} isFavourite={favouriteIds.includes(product.id)} onToggleFavourite={onToggleFavourite} />
      ))}
    </div>
  );
}
