import { describe, expect, it } from "vitest";
import { mapVendorBusinesses } from "./vendorBusinessStore";

describe("mapVendorBusinesses", () => {
  it("maps the API name and type to separate business card fields", () => {
    expect(mapVendorBusinesses([{ id: 4, name: "Vanessa's Paws", business_type: "SERVICE_PROVIDER" }])).toEqual([
      expect.objectContaining({ id: "4", name: "Vanessa's Paws", business_type: "SERVICE_PROVIDER" }),
    ]);
  });

  it("does not substitute the business type when the API name is missing", () => {
    expect(mapVendorBusinesses({ results: [{ id: "draft-1", business_type: "PRODUCT_SELLER" }] })[0]).toMatchObject({
      name: "",
      business_type: "PRODUCT_SELLER",
    });
  });
});
