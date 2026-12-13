import VendorWalletPanel from "../../components/vendor/VendorWalletPanel";
import VendorLayout from "../../layouts/VendorLayout/VendorLayout";
import { useVendorBusiness, useVendorBusinesses } from "../../services/vendorBusinessStore";

export default function VendorWalletPage() {
  const business = useVendorBusiness();
  const { businesses } = useVendorBusinesses();

  return (
    <VendorLayout
      title="Wallet"
      description={business ? `Wallet and payouts for ${business.name}.` : "Wallet and payouts across all your businesses."}
      businessName={business?.name ?? "Your businesses"}
      showBusinessSwitcher={Boolean(business)}
      vendorWorkspace
      mainVendorDashboard={!business}
    >
      <div className="dashboard-content">
        <VendorWalletPanel businessId={business?.id} businesses={businesses} />
      </div>
    </VendorLayout>
  );
}
