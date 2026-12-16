import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import SkeletonBlock from "./components/common/SkeletonBlock";
import SkeletonText from "./components/common/SkeletonText";
import ScrollToTop from "./components/common/ScrollToTop";
import CustomerShell from "./layouts/CustomerShell/CustomerShell";
const BusinessRegistrationForm = lazy(
  () =>
    import("./components/BusinessRegistrationForm/BusinessRegistrationForm"),
);
const ResetPasswordForm = lazy(
  () => import("./components/auth/ResetPasswordForm"),
);
import ProtectedRoute from "./components/auth/ProtectedRoute";
import AuthLayout from "./layouts/AuthLayout/AuthLayout";
import CustomerAwareLayout from "./layouts/CustomerAwareLayout/CustomerAwareLayout";
import PublicLayout from "./layouts/PublicLayout/PublicLayout";
import VendorLayout from "./layouts/VendorLayout/VendorLayout";
const CustomerDashboardLayout = lazy(
  () => import("./pages/Customer/CustomerDashboard"),
);
const CustomerCartPage = lazy(
  () => import("./pages/Customer/CustomerCartPage"),
);
const CustomerOrderHistoryPage = lazy(
  () => import("./pages/Customer/CustomerOrderHistoryPage"),
);
const CustomerCheckoutPage = lazy(
  () => import("./pages/Customer/CustomerCheckoutPage"),
);
const CustomerOrderConfirmationPage = lazy(
  () => import("./pages/Customer/CustomerOrderConfirmationPage"),
);
const SandboxPaymentPage = lazy(
  () => import("./pages/Customer/SandboxPaymentPage"),
);
const PaymentDetailsPage = lazy(
  () => import("./pages/Customer/PaymentDetailsPage"),
);
const BookingPaymentResultPage = lazy(
  () => import("./pages/Customer/BookingPaymentResultPage"),
);
const CustomerReceiptPage = lazy(
  () => import("./pages/Customer/CustomerReceiptPage"),
);
const CustomerDeliveryTrackingPage = lazy(
  () => import("./pages/Customer/CustomerDeliveryTrackingPage"),
);
const CustomerOrderDetailsPage = lazy(
  () => import("./pages/Customer/CustomerOrderDetailsPage"),
);
const MyBookingsPage = lazy(() => import("./pages/Customer/MyBookingsPage"));
const CustomerSupportPage = lazy(
  () => import("./pages/Customer/CustomerSupportPage"),
);
const CustomerSupportRequestDetailsPage = lazy(
  () => import("./pages/Customer/CustomerSupportRequestDetailsPage"),
);
import LandingPage from "./pages/Customer/CustomerLandingPage";
const CustomerLoginPage = lazy(
  () => import("./pages/Customer/CustomerLoginPage"),
);
const CustomerPetCataloguePage = lazy(
  () => import("./pages/Customer/CustomerPetCataloguePage"),
);
const AdoptionRequest = lazy(() => import("./pages/Customer/AdoptionRequest"));
const CustomerVendorProfilePage = lazy(
  () => import("./pages/Customer/CustomerVendorProfilePage"),
);
const CustomerVendorsPage = lazy(
  () => import("./pages/Customer/CustomerVendorsPage"),
);
const EditProfilePage = lazy(() => import("./pages/Customer/EditProfilePage"));
const ExplorePets = lazy(() => import("./pages/Customer/ExplorePets"));
const MerchandisePage = lazy(() => import("./pages/Customer/MerchandisePage"));
const ServicesPage = lazy(() => import("./pages/Customer/ServicesPage"));
const ServiceDetailsPage = lazy(
  () => import("./pages/Customer/ServiceDetailsPage"),
);
const ProductDetailsPage = lazy(
  () => import("./pages/Customer/ProductDetailsPage"),
);
const ForgotPasswordPage = lazy(
  () => import("./pages/Customer/ForgotPasswordPage"),
);
const PetsDetailPage = lazy(() => import("./pages/Customer/PetsDetailPage"));
const ProfilePage = lazy(() => import("./pages/Customer/CustomerProfilePage"));
const RegistrationPage = lazy(
  () => import("./pages/Customer/RegistrationPage"),
);
const PrivacyPage = lazy(() => import("./pages/PrivacyPage"));
const TermsAndConditionsPage = lazy(
  () => import("./pages/TermsAndConditionsPage"),
);
const VerifyEmailPage = lazy(() => import("./pages/VerifyEmailPage"));
const VendorRegistrationPage = lazy(
  () => import("./pages/Vendor/VendorRegistrationPage"),
);
const VendorLandingPage = lazy(
  () => import("./pages/Vendor/VendorLandingPage"),
);
const VendorOrdersPage = lazy(() => import("./pages/Vendor/VendorOrdersPage"));
const VendorDashboardPage = lazy(
  () => import("./pages/Vendor/VendorDashboardPage"),
);
const VendorSupportPage = lazy(
  () => import("./pages/Vendor/VendorSupportPage"),
);
const VendorBusinessDashboardPage = lazy(
  () => import("./pages/Vendor/VendorBusinessDashboardPage"),
);
const VendorWalletPage = lazy(() => import("./pages/Vendor/VendorWalletPage"));
const VendorLoginPage = lazy(() => import("./pages/Vendor/VendorLoginPage"));
const VendorAddPetPage = lazy(() => import("./pages/Vendor/VendorAddPetPage"));
const VendorCataloguePage = lazy(
  () => import("./pages/Vendor/VendorCataloguePage"),
);
const VendorEditPetListing = lazy(
  () => import("./pages/Vendor/VendorEditPetListing"),
);
const VendorPetListingDetailsPage = lazy(
  () => import("./pages/Vendor/VendorPetListingDetailsPage"),
);
const DocumentUpload = lazy(() => import("./pages/Vendor/DocumentUpload"));
const VendorAddServicePage = lazy(
  () => import("./pages/Vendor/VendorAddServicePage"),
);
const VendorBusinessProfilePage = lazy(
  () => import("./pages/Vendor/VendorBusinessProfilePage"),
);
const VendorBusinessDraftPreviewPage = lazy(
  () => import("./pages/Vendor/VendorBusinessDraftPreviewPage"),
);
const VendorCategorySelector = lazy(
  () => import("./pages/Vendor/VendorCategorySelector"),
);
const VendorAvailabilityPage = lazy(
  () => import("./pages/Vendor/VendorAvailabilityPage"),
);
const VendorEditServicePage = lazy(
  () => import("./pages/Vendor/VendorEditServicePage"),
);
const VendorServiceAvailabilityPage = lazy(
  () => import("./pages/Vendor/VendorServiceAvailabilityPage"),
);
const VendorAdoptionApplicationsPage = lazy(
  () => import("./pages/Vendor/VendorAdoptionApplicationsPage"),
);
const CustomerAdoptionPage = lazy(
  () => import("./pages/Customer/CustomerAdoptionPage"),
);
const CustomerNotificationsPage = lazy(
  () => import("./pages/Customer/CustomerNotificationsPage"),
);
const CustomerFavouritesPage = lazy(
  () => import("./pages/Customer/CustomerFavouritesPage"),
);
const ListingComparisonPage = lazy(
  () => import("./pages/Customer/ListingComparisonPage"),
);
const VendorNotificationsPage = lazy(
  () => import("./pages/Vendor/VendorNotificationsPage"),
);
const VendorChangeRequests = lazy(
  () => import("./pages/Vendor/VendorChangeRequests"),
);
const VendorMerchandisePage = lazy(
  () => import("./pages/Vendor/VendorMerchandisePage"),
);
const VendorStoreProfilePage = lazy(
  () => import("./pages/Vendor/VendorStoreProfilePage"),
);
const VendorProfilePage = lazy(
  () => import("./pages/Vendor/VendorProfilePage"),
);
const VendorDashboardCapabilityPage = lazy(
  () => import("./pages/Vendor/VendorDashboardCapabilityPage"),
);
import { VendorBusinessRoute } from "./services/vendorBusinessContext";
function RouteLoadingFallback() {
  return (
    <main
      className="route-loading-fallback"
      role="status"
      aria-label="Loading page"
    >
      <span className="skeleton-visually-hidden">Loading page…</span>
      <SkeletonBlock width="100%" height="3.5rem" variant="pill" />
      <div
        style={{ maxWidth: "72rem", margin: "2rem auto", padding: "0 1rem" }}
      >
        <SkeletonText width="42%" height="2rem" />
        <SkeletonBlock width="100%" height="14rem" variant="rectangular" />
      </div>
    </main>
  );
}
function DraftBusinessRegistrationRoute() {
  const { businessId = "" } = useParams();
  return <BusinessRegistrationForm key={businessId} />;
}
function App() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <ScrollToTop />
      <Routes>
        {/* Public frame: customer or vendor navigation, footer, and legal pages. */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/vendor" element={<VendorLandingPage />} />
          <Route
            path="/terms-and-conditions"
            element={<TermsAndConditionsPage />}
          />
          <Route path="/terms" element={<TermsAndConditionsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<LandingPage />} />
        </Route>
        <Route
          path="/customer/my-requests"
          element={
            <ProtectedRoute role="CUSTOMER">
              <Navigate to="/customer/adoption?view=requests" replace />
            </ProtectedRoute>
          }
        />
        {/* Public pages use customer navigation when a customer is signed in. */}
        <Route element={<CustomerAwareLayout />}>
          <Route path="/compare" element={<ListingComparisonPage />} />
          <Route path="/favourites" element={<CustomerFavouritesPage />} />
          <Route path="/explore-pets" element={<ExplorePets />} />
          <Route path="/merchandise" element={<MerchandisePage />} />
          <Route path="/services" element={<ServicesPage />} />
          <Route path="/services/:serviceId" element={<ServiceDetailsPage />} />
          <Route
            path="/merchandise/:productId"
            element={<ProductDetailsPage />}
          />
          <Route path="/customer/cart" element={<CustomerCartPage />} />
          <Route path="/pets" element={<CustomerPetCataloguePage />} />
          <Route path="/pets/:petId" element={<PetsDetailPage />} />
          <Route path="/vendors" element={<CustomerVendorsPage />} />
          <Route
            path="/vendors/:slug"
            element={<CustomerVendorProfilePage />}
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute role="CUSTOMER">
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile/edit"
            element={
              <ProtectedRoute role="CUSTOMER">
                <EditProfilePage />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* AUTH: logo chip only */}
        <Route element={<AuthLayout />}>
          <Route path="/registration" element={<RegistrationPage />} />
          <Route path="/login" element={<CustomerLoginPage />} />
          <Route path="/customer-login" element={<CustomerLoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/reset-password" element={<ResetPasswordForm />} />
          <Route path="/vendor/login" element={<VendorLoginPage />} />
          <Route path="/vendor-login" element={<VendorLoginPage />} />
          <Route
            path="/vendor/register/*"
            element={<VendorRegistrationPage />}
          />
          <Route
            path="/vendor-registration"
            element={<VendorRegistrationPage />}
          />
          <Route
            path="/register.vendor/*"
            element={<VendorRegistrationPage />}
          />
        </Route>

        {/* CUSTOMER ACCOUNT PAGES (these render their own navigation) */}
        <Route
          path="/customer/dashboard"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerDashboardLayout />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/adoption"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerAdoptionPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/notifications"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerNotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/favourites"
          element={
            <ProtectedRoute role="CUSTOMER">
              <Navigate to="/favourites" replace />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/checkout"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerCheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/payment"
          element={
            <ProtectedRoute role="CUSTOMER">
              <SandboxPaymentPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/booking-payment/result/:bookingId"
          element={
            <ProtectedRoute role="CUSTOMER">
              <BookingPaymentResultPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/payment/details/:orderId"
          element={
            <ProtectedRoute role="CUSTOMER">
              <PaymentDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/order-confirmation/:orderId"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerOrderConfirmationPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/receipt"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerReceiptPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/receipt/:orderId"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerReceiptPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/tracking"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerDeliveryTrackingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/tracking/:orderId"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerDeliveryTrackingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/sandbox-pay"
          element={
            <ProtectedRoute role="CUSTOMER">
              <SandboxPaymentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/payment/result/:orderId"
          element={
            <ProtectedRoute role="CUSTOMER">
              <SandboxPaymentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/payment/cancelled"
          element={
            <ProtectedRoute role="CUSTOMER">
              <SandboxPaymentPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/customer/orders"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerOrderHistoryPage />
            </ProtectedRoute>
          }
        />

        {/* Customer's service bookings */}
        <Route
          path="/customer/bookings"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<MyBookingsPage />} />
        </Route>

        {/* Customer support requests, inside the customer dashboard shell */}
        <Route
          path="/customer/support"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<CustomerSupportPage />} />
          <Route
            path=":requestId"
            element={<CustomerSupportRequestDetailsPage />}
          />
        </Route>

        <Route
          path="/customer/orders/:orderId"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerOrderDetailsPage />
            </ProtectedRoute>
          }
        />

        {/* Adoption applications require a customer session and dashboard shell. */}
        <Route
          path="/adoption-request"
          element={
            <ProtectedRoute role="CUSTOMER">
              <CustomerShell />
            </ProtectedRoute>
          }
        >
          <Route index element={<AdoptionRequest />} />
        </Route>

        <Route
          path="/vendor/orders"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorOrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/notifications"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorNotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/support"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorSupportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/messages"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorDashboardCapabilityPage
                title="Customer Messages"
                description="Customer conversations across your businesses."
              >
                General customer conversations are not supported by the current
                API. This page does not combine adoption application messages
                with general conversations.
              </VendorDashboardCapabilityPage>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/reviews"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorDashboardCapabilityPage
                title="Reviews"
                description="Reviews associated with your businesses."
              >
                The current API provides reviews by individual item and does not
                expose a vendor-wide review list. A central reviews feed cannot
                be loaded from the available endpoints.
              </VendorDashboardCapabilityPage>
            </ProtectedRoute>
          }
        />

        {/* VENDOR AREA */}
        <Route
          path="/vendor/merchandise"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorMerchandisePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business-registration"
          element={
            <ProtectedRoute role="VENDOR">
              <BusinessRegistrationForm />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business-registration/:businessId"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <DraftBusinessRegistrationRoute />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/draft-preview"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorBusinessDraftPreviewPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/dashboard"
          element={
            <ProtectedRoute role="VENDOR" requireVendorBusiness>
              <VendorDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/wallet"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorWalletPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/profile"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/store-profile"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorStoreProfilePage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/vendor/availability"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorAvailabilityPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/change-requests"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorChangeRequests />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/listings"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorCataloguePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/adoption-applications"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorAdoptionApplicationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/listings/new"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorAddPetPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/listings/:petId"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorPetListingDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/services/new"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorAddServicePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/services/:serviceId/edit"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorEditServicePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/edit-pet/:petId"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorEditPetListing />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/services/:serviceId/availability"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorServiceAvailabilityPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/documents/:businessId"
          element={
            <ProtectedRoute role="VENDOR">
              <DocumentUpload />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business-profile"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/categories"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorLayout
                title="Vendor Categories"
                description="Manage your pet categories and listings."
              >
                <VendorCategorySelector />
              </VendorLayout>
            </ProtectedRoute>
          }
        />
        {/* Business workspaces reuse the existing vendor pages and layout. */}
        <Route
          path="/vendor/business/:businessId/dashboard"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorBusinessDashboardPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/wallet"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorWalletPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/availability"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorAvailabilityPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/services"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorAvailabilityPage view="catalog" />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/notifications"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorNotificationsPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/profile"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorProfilePage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/businesses"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorBusinessProfilePage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/store-profile"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorStoreProfilePage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/listings"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorCataloguePage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/listings/new"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorAddPetPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/listings/:petId"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorPetListingDetailsPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/edit-pet/:petId"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorEditPetListing />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/services/new"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorAddServicePage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/services/:serviceId/edit"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorEditServicePage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/services/:serviceId/availability"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorServiceAvailabilityPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/orders"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorOrdersPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/merchandise"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorMerchandisePage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/adoption-applications"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <VendorAdoptionApplicationsPage />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/vendor/business/:businessId/documents"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorBusinessRoute>
                <DocumentUpload />
              </VendorBusinessRoute>
            </ProtectedRoute>
          }
        />
        {/* Keep the previous catch-all behavior for other vendor URLs. */}
        <Route
          path="/vendor/*"
          element={
            <ProtectedRoute role="VENDOR">
              <VendorDashboardPage />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Suspense>
  );
}

export default App;
