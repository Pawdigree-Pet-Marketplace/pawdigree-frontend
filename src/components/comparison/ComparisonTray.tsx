import { useState } from "react";
import { ImageOff, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import Button from "../common/Button";
import { useComparison } from "../../context/ComparisonContext";
import "./ComparisonTray.css";

const CUSTOMER_BROWSE_ROOTS = [
  "/",
  "/merchandise",
  "/services",
  "/explore-pets",
  "/pets",
  "/compare",
  "/favourites",
  "/vendors",
];

function TrayThumbnail({ image }: { image?: string }) {
  const [failed, setFailed] = useState(false);

  if (!image || failed) {
    return (
      <span className="comparison-tray__image-fallback" aria-hidden="true">
        <ImageOff size={16} />
      </span>
    );
  }

  return (
    <img
      className="comparison-tray__image"
      src={image}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}

export default function ComparisonTray() {
  const { selectedListings, removeListing, clearComparison, canCompare } =
    useComparison();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isCustomerBrowsePage = CUSTOMER_BROWSE_ROOTS.some(
    (root) =>
      pathname === root ||
      (root !== "/" && pathname.startsWith(`${root}/`)),
  );

  if (selectedListings.length === 0 || !isCustomerBrowsePage) return null;

  return (
    <>
      <aside className="comparison-tray" aria-label="Listing comparison tray">
        <div className="comparison-tray__heading">
          <strong>Compare listings</strong>
          <span role="status" aria-live="polite" aria-atomic="true">
            {selectedListings.length} of 3 selected
          </span>
          {selectedListings.length === 3 && (
            <span className="comparison-tray__limit">
              Maximum reached
            </span>
          )}
        </div>

        <ul className="comparison-tray__list">
          {selectedListings.map((listing) => {
            const name =
              listing.display_name ?? `Listing #${listing.listing_id}`;
            return (
              <li
                className="comparison-tray__item"
                key={`${listing.listing_type}-${listing.listing_id}`}
              >
                <TrayThumbnail image={listing.display_image} />
                <span className="comparison-tray__name" title={name}>
                  {name}
                </span>
                <button
                  type="button"
                  className="comparison-tray__remove"
                  aria-label={`Remove ${name} from comparison`}
                  onClick={() => removeListing(listing.listing_id)}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="comparison-tray__actions">
          <button
            type="button"
            className="comparison-tray__clear"
            onClick={clearComparison}
          >
            Clear
          </button>
          <div className="comparison-tray__view-group">
            {!canCompare && (
              <span className="comparison-tray__hint">
                Select one more to compare
              </span>
            )}
            <Button
              className="comparison-tray__view"
              disabled={!canCompare}
              onClick={() => navigate("/compare")}
            >
              View comparison
            </Button>
          </div>
        </div>
      </aside>
      <div className="comparison-tray-spacer" aria-hidden="true" />
    </>
  );
}
