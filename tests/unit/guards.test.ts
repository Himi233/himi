import { describe, expect, it } from "vitest";
import { buildLoginRedirect, matchRouteGuard, ROUTE_GUARDS, type RouteGuardRule } from "@/crosscutting/guards";

const rules: readonly RouteGuardRule[] = [
  { prefix: "/me", require: "session", loginPath: "/login" },
  { prefix: "/admin", require: "admin", loginPath: "/admin/login" },
  { prefix: "/admin/users", require: "admin", loginPath: "/admin/login" },
];

describe("route guards", () => {
  it("has an empty guard table during the skeleton phase", () => {
    expect(ROUTE_GUARDS).toHaveLength(0);
  });

  it("matches a prefix itself and nested paths, but not sibling prefixes", () => {
    expect(matchRouteGuard("/me", rules)?.loginPath).toBe("/login");
    expect(matchRouteGuard("/me/", rules)?.loginPath).toBe("/login");
    expect(matchRouteGuard("/me/settings", rules)?.loginPath).toBe("/login");
    expect(matchRouteGuard("/members", rules)).toBeNull();
    expect(matchRouteGuard("/", rules)).toBeNull();
  });

  it("picks the most specific matching rule", () => {
    expect(matchRouteGuard("/admin/users/42", rules)?.prefix).toBe("/admin/users");
    expect(matchRouteGuard("/admin", rules)?.prefix).toBe("/admin");
  });

  it("builds an encoded login redirect with a safe next parameter", () => {
    const rule = rules[0];
    expect(rule).toBeDefined();
    if (rule === undefined) return;
    expect(buildLoginRedirect(rule, "/me/?tab=profile")).toBe("/login?next=%2Fme%2F%3Ftab%3Dprofile");
    expect(buildLoginRedirect(rule, "//evil.example")).toBe("/login?next=%2F");
  });
});
