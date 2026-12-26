import { http, HttpResponse } from "msw";
import type {
  PlatformAuditEntry,
  PlatformInvoice,
  PlatformInvoiceMarkPaid,
  PlatformRole,
  PlatformRoleCreate,
  PlatformRoleUpdate,
  PlatformSession,
  PlatformSessionCreate,
  PlatformStaff,
  PlatformTenant,
  PlatformTenantDetail,
  PlatformTenantExtend,
  PlatformTenantSuspend,
  PlatformTenantUnsuspend,
  SubscriptionStatus,
} from "../src/lib/api/generated/model/index.valibot.ts";
import type { ErrorCode } from "../src/lib/api/request.ts";
import { addDays, addMonths, dateInWib, daysBetween } from "../src/lib/wib.ts";

/** As its dates give it. `asDetail` adds what follows from them. */
type Shop = Omit<PlatformTenantDetail, "id" | "graceEndsBefore"> & {
  id: string;
};

export const COOKIE = "draft-staff";
/** The day on which the design is drawn. Every date moves along with today. */
const DRAWN_ON = "2026-12-24";
const LIMIT_DAYS = { trial: 30, grace: 14 };

const id = (serial: string) => `0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b${serial}`;

export const draftShops = {
  grace: id("0001"),
  trial: id("0002"),
  active: id("0003"),
  readOnly: id("0004"),
  newTrial: id("0005"),
};

export function ok(result: unknown, init: ResponseInit = {}) {
  const meta = Array.isArray(result)
    ? { total: result.length, hasMore: false }
    : {};
  return HttpResponse.json(
    { success: true, message: "OK.", meta, errors: [], result },
    init,
  );
}

export function fail(status: number, code: ErrorCode, field = "_root") {
  const message = "The request failed.";
  return HttpResponse.json(
    {
      success: false,
      message,
      meta: {},
      errors: [{ code, field, message }],
      result: null,
    },
    { status },
  );
}

type Draft = {
  /** Who is signed in without a cookie, for tests. */
  signedInAs?: "Maya Kartika" | "Bagas Prakoso" | "Intan Permata";
  /** Another clock, for a browser test that fixes the time of its page. */
  now?: () => Date;
};

/**
 * The example data and the operations on it. Each call starts afresh. Another
 * draft adds its shops, people and permissions to the lists, so that both show
 * the same ones.
 */
export function createExample({ signedInAs, now = () => new Date() }: Draft) {
  const shift = daysBetween(DRAWN_ON, dateInWib(now()));
  /** A time in WIB as the design has it. */
  const at = (time: string) =>
    addDays(new Date(`${time}:00+07:00`), shift).toISOString();

  const roles: PlatformRole[] = [
    {
      id: id("1001"),
      name: "Owner",
      isOwner: true,
      permissions: [
        "invoices.view",
        "invoices.mark-paid",
        "audit.view",
        "tenants.extend",
      ],
      createdAt: at("2026-10-01T09:00"),
    },
    {
      id: id("1002"),
      name: "Keuangan",
      isOwner: false,
      permissions: ["invoices.view", "invoices.mark-paid", "tenants.extend"],
      createdAt: at("2026-10-01T09:00"),
    },
  ];
  const staff = [
    { id: id("2001"), name: "Maya Kartika", email: "maya@example.com" },
    { id: id("2002"), name: "Bagas Prakoso", email: "bagas@example.com" },
  ].map((person, index) => ({ ...person, roleId: roles[index]?.id }));

  const shops: Shop[] = [
    {
      id: draftShops.newTrial,
      name: "Ayam Geprek Bu Tini",
      createdAt: at("2026-12-09T10:00"),
      subscription: {
        status: {
          state: "trial",
          sellingAllowed: true,
          stateEndsAt: at("2027-01-08T10:00"),
          changedAt: at("2026-12-09T10:00"),
          suspendedAt: null,
        },
        billingInterval: null,
        trialEndsAt: at("2027-01-08T10:00"),
        currentPeriodStart: null,
        currentPeriodEnd: null,
        graceEndsAt: null,
        deletionScheduledAt: null,
        billableOutlets: 1,
      },
      outlets: [{ id: id("3005"), name: "Geprek Bu Tini", isActive: true }],
      owners: [{ name: "Tini Hartati", email: "tini@example.com" }],
      lastExtension: null,
      suspension: null,
    },
    {
      id: draftShops.trial,
      name: "Roti Kukus Melati",
      createdAt: at("2026-11-26T10:00"),
      subscription: {
        status: {
          state: "trial",
          sellingAllowed: true,
          stateEndsAt: at("2026-12-26T10:00"),
          changedAt: at("2026-11-26T10:00"),
          suspendedAt: null,
        },
        billingInterval: null,
        trialEndsAt: at("2026-12-26T10:00"),
        currentPeriodStart: null,
        currentPeriodEnd: null,
        graceEndsAt: null,
        deletionScheduledAt: null,
        billableOutlets: 1,
      },
      outlets: [{ id: id("3002"), name: "Pasar Segiri", isActive: true }],
      owners: [{ name: "Melati Kusuma", email: "melati@example.com" }],
      lastExtension: null,
      suspension: null,
    },
    {
      id: draftShops.grace,
      name: "Kedai Mahakam",
      createdAt: at("2026-11-20T10:00"),
      subscription: {
        status: {
          state: "grace",
          sellingAllowed: true,
          stateEndsAt: at("2026-12-27T10:00"),
          changedAt: at("2026-12-20T10:00"),
          suspendedAt: null,
        },
        billingInterval: null,
        trialEndsAt: at("2026-12-20T10:00"),
        currentPeriodStart: null,
        currentPeriodEnd: null,
        graceEndsAt: at("2026-12-27T10:00"),
        deletionScheduledAt: null,
        billableOutlets: 1,
      },
      outlets: [{ id: id("3001"), name: "Tepian Mahakam", isActive: true }],
      owners: [{ name: "Yusuf Ramadhan", email: "yusuf@example.com" }],
      lastExtension: null,
      suspension: null,
    },
    {
      id: draftShops.readOnly,
      name: "Minimarket Berkah Jaya",
      createdAt: at("2026-10-28T10:00"),
      subscription: {
        status: {
          state: "read_only",
          sellingAllowed: false,
          stateEndsAt: null,
          changedAt: at("2026-12-04T10:00"),
          suspendedAt: null,
        },
        billingInterval: null,
        trialEndsAt: at("2026-11-27T10:00"),
        currentPeriodStart: null,
        currentPeriodEnd: null,
        graceEndsAt: null,
        deletionScheduledAt: at("2027-12-04T10:00"),
        billableOutlets: 2,
      },
      outlets: [
        { id: id("3004"), name: "Berkah Jaya 1", isActive: true },
        { id: id("3014"), name: "Berkah Jaya 2", isActive: true },
      ],
      owners: [{ name: "Hendra Saputra", email: "hendra@example.com" }],
      lastExtension: null,
      suspension: null,
    },
    {
      id: draftShops.active,
      name: "Toko Sembako Sumber Rejeki",
      createdAt: at("2026-10-15T10:00"),
      subscription: {
        status: {
          state: "active",
          sellingAllowed: true,
          stateEndsAt: at("2027-01-14T00:00"),
          changedAt: at("2026-11-14T10:00"),
          suspendedAt: null,
        },
        billingInterval: "monthly",
        trialEndsAt: at("2026-11-14T10:00"),
        currentPeriodStart: at("2026-11-14T10:00"),
        currentPeriodEnd: at("2027-01-14T00:00"),
        graceEndsAt: null,
        deletionScheduledAt: null,
        billableOutlets: 1,
      },
      outlets: [{ id: id("3003"), name: "Sumber Rejeki", isActive: true }],
      owners: [{ name: "Siti Rahma", email: "siti@example.com" }],
      lastExtension: null,
      suspension: null,
    },
  ];

  type InvoiceDates = Pick<
    PlatformInvoice,
    "issuedAt" | "periodStart" | "periodEnd" | "dueAt" | "paidAt"
  >;
  const invoice = (
    tenantId: string,
    number: string,
    dates: InvoiceDates,
  ): Omit<PlatformInvoice, "tenant"> & { tenantId: string } => ({
    id: id(`4${number.slice(-3)}`),
    tenantId,
    number,
    status: dates.paidAt === null ? "open" : "paid",
    buyerName: shops.find((shop) => shop.id === tenantId)?.name ?? "",
    billingInterval: "monthly",
    paymentReference: dates.paidAt === null ? null : "BCA 1212 0093",
    total: 199_000,
    ...dates,
  });
  const invoices = [
    invoice(draftShops.grace, "INV-100104", {
      issuedAt: at("2026-12-06T10:00"),
      periodStart: at("2026-12-20T10:00"),
      periodEnd: at("2027-01-20T10:00"),
      dueAt: at("2026-12-20T10:00"),
      paidAt: null,
    }),
    invoice(draftShops.trial, "INV-100108", {
      issuedAt: at("2026-12-12T10:00"),
      periodStart: at("2026-12-26T10:00"),
      periodEnd: at("2027-01-26T10:00"),
      dueAt: at("2026-12-26T10:00"),
      paidAt: null,
    }),
    invoice(draftShops.readOnly, "INV-100089", {
      issuedAt: at("2026-11-13T10:00"),
      periodStart: at("2026-11-27T10:00"),
      periodEnd: at("2026-12-27T10:00"),
      dueAt: at("2026-11-27T10:00"),
      paidAt: null,
    }),
    invoice(draftShops.active, "INV-100101", {
      issuedAt: at("2026-11-29T10:00"),
      periodStart: at("2026-12-14T00:00"),
      periodEnd: at("2027-01-14T00:00"),
      dueAt: at("2026-12-14T00:00"),
      paidAt: at("2026-12-12T00:00"),
    }),
    invoice(draftShops.active, "INV-100083", {
      issuedAt: at("2026-10-31T10:00"),
      periodStart: at("2026-11-14T10:00"),
      periodEnd: at("2026-12-14T00:00"),
      dueAt: at("2026-11-14T10:00"),
      paidAt: at("2026-11-13T00:00"),
    }),
  ];
  const log: PlatformAuditEntry[] = [];

  const staffWithRole = (person: (typeof staff)[number]): PlatformStaff => {
    const role = roles.find(({ id: roleId }) => roleId === person.roleId);
    if (!role) throw new Error(`${person.name} has no role`);
    return {
      id: person.id,
      name: person.name,
      email: person.email,
      role: { id: role.id, name: role.name, isOwner: role.isOwner },
      hasAccess: true,
      setupLinkExpiresAt: null,
      createdAt: at("2026-10-01T09:00"),
    };
  };

  function sessionOf(person: (typeof staff)[number]): PlatformSession {
    const { role, name, email } = staffWithRole(person);
    return {
      staffId: person.id,
      name,
      email,
      role,
      permissions:
        roles.find(({ id: roleId }) => roleId === role.id)?.permissions ?? [],
      csrfToken: "d".repeat(64),
      idleExpiresAt: addDays(now(), 1).toISOString(),
      expiresAt: addDays(now(), 1).toISOString(),
    };
  }

  function readSession(request: Request): PlatformSession | undefined {
    const cookie = new RegExp(`${COOKIE}=([^;]*)`).exec(
      request.headers.get("cookie") ?? "",
    )?.[1];
    const person = staff.find((one) =>
      cookie === undefined ? one.name === signedInAs : one.id === cookie,
    );
    return person && sessionOf(person);
  }

  /** The state stays the one of the dates during a suspension. */
  const statusOf = ({
    subscription: { status },
    suspension,
  }: Shop): SubscriptionStatus =>
    suspension
      ? { ...status, sellingAllowed: false, suspendedAt: suspension.at }
      : status;

  const graceEndsBefore = ({ subscription: { status } }: Shop) =>
    status.state === "grace"
      ? addMonths(new Date(status.changedAt), 1).toISOString()
      : null;

  const asDetail = (shop: Shop): PlatformTenantDetail => ({
    ...shop,
    subscription: {
      ...shop.subscription,
      status: statusOf(shop),
      deletionScheduledAt: shop.suspension
        ? null
        : shop.subscription.deletionScheduledAt,
    },
    graceEndsBefore: graceEndsBefore(shop),
  });

  const asRow = (shop: Shop): PlatformTenant => ({
    id: shop.id,
    name: shop.name,
    createdAt: shop.createdAt,
    subscriptionStatus: statusOf(shop),
    activeOutletCount: shop.outlets.filter(({ isActive }) => isActive).length,
  });

  function asInvoice({
    tenantId,
    ...rest
  }: (typeof invoices)[number]): PlatformInvoice {
    const shop = shops.find((one) => one.id === tenantId);
    if (!shop) throw new Error(`${rest.number} has no shop`);
    return {
      ...rest,
      tenant: {
        id: shop.id,
        name: shop.name,
        subscriptionStatus: statusOf(shop),
      },
    };
  }

  type Write = {
    session: PlatformSession;
    shop: Shop;
    record: (
      action: string,
      details: PlatformAuditEntry["details"],
      invoiceNumber?: string,
    ) => void;
  };

  /** The checks that every change of a shop starts with. */
  function startWrite(
    request: Request,
    shopId: unknown,
    isAllowed: (session: PlatformSession) => boolean,
  ): Write | Response {
    const session = readSession(request);
    if (!session) return fail(401, "E-110006");
    if (!isAllowed(session)) return fail(403, "E-110011");
    const shop = shops.find((one) => one.id === shopId);
    if (!shop) return fail(404, "E-700011");
    return {
      session,
      shop,
      record: (action, details, invoiceNumber) =>
        log.unshift({
          id: crypto.randomUUID(),
          at: now().toISOString(),
          actorStaffId: session.staffId,
          actorName: session.name,
          actorKind: "staff",
          action,
          tenantId: shop.id,
          tenantName: shop.name,
          invoiceNumber: invoiceNumber ?? null,
          details,
        }),
    };
  }

  const isOwner = ({ role }: PlatformSession) => role.isOwner;

  const handlers = [
    http.get("*/api/platform/auth/get-session", ({ request }) => {
      const session = readSession(request);
      return session ? ok(session) : fail(401, "E-110006");
    }),
    // Any password and any code will do.
    http.post("*/api/platform/auth/sign-in", async ({ request }) => {
      const { email } = (await request.json()) as PlatformSessionCreate;
      const person = staff.find((one) => one.email === email.toLowerCase());
      if (!person) return fail(401, "E-700001");
      return ok(sessionOf(person), {
        headers: { "Set-Cookie": `${COOKIE}=${person.id}; Path=/` },
      });
    }),
    http.post("*/api/platform/auth/sign-out", () =>
      ok(null, { headers: { "Set-Cookie": `${COOKIE}=; Path=/; Max-Age=0` } }),
    ),

    http.get("*/api/platform/tenants", ({ request }) => {
      const { searchParams } = new URL(request.url);
      const state = searchParams.get("state");
      const search = searchParams.get("search")?.toLowerCase() ?? "";
      const sort = searchParams.get("sort") ?? "name";
      const key = sort.endsWith("createdAt") ? "createdAt" : "name";
      const rows = shops
        .filter(
          (shop) =>
            state === null ||
            state ===
              (shop.suspension ? "suspended" : shop.subscription.status.state),
        )
        .filter(
          (shop) =>
            shop.name.toLowerCase().includes(search) ||
            invoices.some(
              ({ tenantId, number }) =>
                tenantId === shop.id && number.toLowerCase().includes(search),
            ),
        )
        .map(asRow)
        .toSorted((a, b) => a[key].localeCompare(b[key]));
      return ok(sort.startsWith("-") ? rows.toReversed() : rows);
    }),
    http.get("*/api/platform/tenants/:tenantId", ({ params }) => {
      const shop = shops.find((one) => one.id === params.tenantId);
      return shop ? ok(asDetail(shop)) : fail(404, "E-700011");
    }),
    http.post(
      "*/api/platform/tenants/:tenantId/extend",
      async ({ request, params }) => {
        const write = startWrite(
          request,
          params.tenantId,
          ({ permissions }) =>
            permissions.includes("invoices.view") &&
            permissions.includes("tenants.extend"),
        );
        if (write instanceof Response) return write;
        const { session, shop, record } = write;
        const body = (await request.json()) as PlatformTenantExtend;
        const { subscription } = shop;
        const { state, stateEndsAt } = subscription.status;
        if (shop.suspension) return fail(409, "E-700023");
        if (
          (state !== "trial" && state !== "grace") ||
          stateEndsAt === null ||
          (state === "trial" && subscription.currentPeriodStart !== null)
        ) {
          return fail(409, "E-700019");
        }
        if (Date.parse(body.stateEndsAt) !== Date.parse(stateEndsAt)) {
          return fail(409, "E-700020", "stateEndsAt");
        }
        if (!isOwner(session) && shop.lastExtension) {
          return fail(403, "E-700021");
        }
        if (!isOwner(session) && body.days > LIMIT_DAYS[state]) {
          return fail(403, "E-700022", "days");
        }
        const end = addDays(new Date(stateEndsAt), body.days);
        const endsAt = end.toISOString();
        const before = graceEndsBefore(shop);
        if (before !== null && endsAt >= before) {
          return fail(409, "E-700025", "days");
        }
        subscription.status = { ...subscription.status, stateEndsAt: endsAt };
        if (state === "grace") subscription.graceEndsAt = endsAt;
        else {
          subscription.trialEndsAt = endsAt;
          const open = invoices.find(
            ({ tenantId, status }) => tenantId === shop.id && status === "open",
          );
          if (open) {
            open.periodStart = endsAt;
            open.dueAt = endsAt;
            open.periodEnd = addMonths(
              end,
              open.billingInterval === "yearly" ? 12 : 1,
            ).toISOString();
          }
        }
        shop.lastExtension = {
          days: body.days,
          at: now().toISOString(),
          actorName: session.name,
        };
        record("tenant.extend", {
          state,
          days: body.days,
          endsAt,
          reason: body.reason,
        });
        return ok(asDetail(shop));
      },
    ),
    http.post(
      "*/api/platform/tenants/:tenantId/suspend",
      async ({ request, params }) => {
        const write = startWrite(request, params.tenantId, isOwner);
        if (write instanceof Response) return write;
        const { session, shop, record } = write;
        if (shop.suspension) return fail(409, "E-700023");
        const { reason } = (await request.json()) as PlatformTenantSuspend;
        shop.suspension = {
          at: now().toISOString(),
          actorName: session.name,
          reason,
        };
        record("tenant.suspend", { reason });
        return ok(asDetail(shop));
      },
    ),
    http.post(
      "*/api/platform/tenants/:tenantId/unsuspend",
      async ({ request, params }) => {
        const write = startWrite(request, params.tenantId, isOwner);
        if (write instanceof Response) return write;
        const { shop, record } = write;
        const { reason, suspendedAt } =
          (await request.json()) as PlatformTenantUnsuspend;
        if (
          !shop.suspension ||
          Date.parse(suspendedAt) !== Date.parse(shop.suspension.at)
        ) {
          return fail(409, "E-700024");
        }
        shop.suspension = null;
        record("tenant.unsuspend", { reason });
        return ok(asDetail(shop));
      },
    ),

    http.get("*/api/platform/invoices", ({ request }) => {
      const { searchParams } = new URL(request.url);
      const sort = searchParams.get("sort") ?? "dueAt";
      const rows = invoices
        .filter(
          ({ tenantId, status }) =>
            [null, tenantId].includes(searchParams.get("tenantId")) &&
            [null, status as string].includes(searchParams.get("status")),
        )
        .map(asInvoice)
        .toSorted((a, b) => a.dueAt.localeCompare(b.dueAt));
      return ok(sort.startsWith("-") ? rows.toReversed() : rows);
    }),
    http.get("*/api/platform/invoices/:invoiceId", ({ params }) => {
      const found = invoices.find((one) => one.id === params.invoiceId);
      return found ? ok(asInvoice(found)) : fail(404, "E-700012");
    }),
    http.post(
      "*/api/platform/invoices/:invoiceId/mark-paid",
      async ({ request, params }) => {
        const found = invoices.find((one) => one.id === params.invoiceId);
        const write = startWrite(request, found?.tenantId, ({ permissions }) =>
          permissions.includes("invoices.mark-paid"),
        );
        if (write instanceof Response) return write;
        if (!found) return fail(404, "E-700012");
        if (found.status === "paid") return fail(409, "E-700013");
        const { paidOn, reference = null } =
          (await request.json()) as PlatformInvoiceMarkPaid;
        const { subscription } = write.shop;
        found.status = "paid";
        found.paidAt = new Date(`${paidOn}T00:00:00+07:00`).toISOString();
        // The days without a till are not paid for.
        if (
          subscription.status.state === "read_only" &&
          found.paidAt > found.periodStart
        ) {
          found.periodStart = found.paidAt;
          found.periodEnd = addMonths(
            new Date(found.paidAt),
            found.billingInterval === "yearly" ? 12 : 1,
          ).toISOString();
        }
        found.paymentReference = reference;
        subscription.currentPeriodStart = found.periodStart;
        subscription.currentPeriodEnd = found.periodEnd;
        // A payment does not end the trial.
        if (subscription.status.state !== "trial") {
          subscription.graceEndsAt = null;
          subscription.deletionScheduledAt = null;
          subscription.status = {
            state: "active",
            sellingAllowed: true,
            stateEndsAt: found.periodEnd,
            changedAt: found.periodStart,
            suspendedAt: null,
          };
        }
        write.record(
          "invoice.mark_paid",
          { total: found.total, paidOn, reference },
          found.number,
        );
        return ok(asInvoice(found));
      },
    ),

    http.get("*/api/platform/audit-entries", ({ request }) => {
      const { searchParams } = new URL(request.url);
      const from = searchParams.get("from") ?? "";
      const to = searchParams.get("to");
      return ok(
        log.filter(
          (entry) =>
            entry.at >= from &&
            (to === null || entry.at < to) &&
            (["actorStaffId", "tenantId", "action"] as const).every((key) =>
              [null, entry[key]].includes(searchParams.get(key)),
            ),
        ),
      );
    }),
    http.get("*/api/platform/audit-actors", () =>
      ok(
        staff.map(({ id: staffId, name }) => ({
          staffId,
          name,
          isRemoved: false,
        })),
      ),
    ),

    http.get("*/api/platform/staff", ({ request }) => {
      const roleId = new URL(request.url).searchParams.get("roleId");
      return ok(
        staff
          .filter((person) => [null, person.roleId].includes(roleId))
          .map(staffWithRole),
      );
    }),
    http.get("*/api/platform/roles", () => ok(roles)),
    http.post("*/api/platform/roles", async ({ request }) => {
      const body = (await request.json()) as PlatformRoleCreate;
      const role = {
        ...body,
        isOwner: false,
        createdAt: now().toISOString(),
      };
      roles.push(role);
      return ok(role, { status: 201 });
    }),
    http.patch("*/api/platform/roles/:roleId", async ({ request, params }) => {
      const role = roles.find((one) => one.id === params.roleId);
      if (!role) return fail(404, "E-700007");
      Object.assign(role, (await request.json()) as PlatformRoleUpdate);
      return ok(role);
    }),
  ];
  return {
    handlers,
    now,
    at,
    roles,
    staff,
    shops,
    invoices,
    log,
    sessionOf,
    readSession,
  };
}
export type Example = ReturnType<typeof createExample>;

export const createHandlers = (draft: Draft = {}) =>
  createExample(draft).handlers;

/** The one that the dev server shows. */
export const example = createExample({});
export const { handlers } = example;
