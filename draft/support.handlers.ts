import { http, HttpResponse } from "msw";
import type {
  PlatformAuditEntry,
  PlatformFailedOperation,
  PlatformFailedOperationDetail,
  PlatformRole,
  PlatformSession,
  PlatformSupportAccess,
  PlatformTill,
  Sale,
  SaleSummary,
  SaleTender,
} from "../src/lib/api/generated/model/index.valibot.ts";
import { dateInWib } from "../src/lib/wib.ts";
import {
  draftShops,
  type Example,
  example,
  fail,
  ok,
} from "./extend.handlers.ts";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const WIB = 7 * 60 * MINUTE;

const uuid = (n: number) =>
  `0196a3f0-7b3c-7d2e-9c1a-${n.toString(16).padStart(12, "0")}`;

export const SHOP_ID = "0196a3f0-7b3c-7d2e-9c1a-5e4f6a7b0006";
export const NEW_SHOP_ID = draftShops.newTrial;
export const REASON = "Kasir A di Kemang gagal mengirim 3 penjualan";

const outlets = {
  bintaro: { id: uuid(0x111), name: "Bintaro", isActive: true },
  kemang: { id: uuid(0x112), name: "Kemang", isActive: true },
  sudirman: { id: uuid(0x113), name: "Sudirman", isActive: true },
  tebet: { id: uuid(0x114), name: "Tebet", isActive: true },
};
type OutletKey = keyof typeof outlets;

const shopOwner = { name: "Rina Wijaya", email: "rina.wijaya@example.com" };

type Permission = PlatformRole["permissions"][number];
const permissions: Permission[] = ["tills.view", "support-access.request"];
const supportRoleId = uuid(0x302);
const supportStaff = {
  id: uuid(0x402),
  name: "Intan Permata",
  email: "intan@example.com",
  roleId: supportRoleId,
};

const SHOP = `/shops/${SHOP_ID}`;

function leadTo(location: string) {
  const headers = { location, "cache-control": "no-store" };
  return new HttpResponse(null, { status: 302, headers });
}

/** One page of a list that pages by cursor. The cursor is a row number here. */
function page<Row extends object>(rows: Row[], request: Request) {
  const params = new URL(request.url).searchParams;
  const start = Number(params.get("cursor") ?? 0);
  const end = start + Number(params.get("limit") ?? 50);
  const hasMore = end < rows.length;
  return HttpResponse.json({
    success: true,
    message: "OK.",
    meta: { hasMore, ...(hasMore && { nextCursor: String(end) }) },
    errors: [],
    result: rows.slice(start, end),
  });
}

type StoredAccess = Omit<PlatformSupportAccess, "state"> & {
  tenantId: string;
  staffId: string;
  isRefused: boolean;
};

/**
 * Adds a shop with tills and sales to the example, and a person with the role
 * of support. The functions do what the owner of the shop does in the web back
 * office, for the request of one member of the staff. The sales of today are
 * dated from the moment they are made.
 */
export function addSupport({
  handlers: exampleHandlers,
  now,
  at,
  roles,
  staff,
  shops,
  invoices,
  log,
  readSession,
}: Example) {
  const start = now();
  const today = Math.floor((start.getTime() + WIB) / DAY) * DAY - WIB;
  const minutesAgo = (minutes: number) =>
    new Date(start.getTime() - minutes * MINUTE).toISOString();
  /** A time of the clock in WIB, so many days before today. */
  const daysAgo = (days: number, clock = "00:00") => {
    const [hours = 0, minutes = 0] = clock.split(":").map(Number);
    return new Date(
      today - days * DAY + (hours * 60 + minutes) * MINUTE,
    ).toISOString();
  };

  const failures = makeFailures(daysAgo);
  const tills = makeTills(minutesAgo, daysAgo);
  const sales = makeSales(minutesAgo, daysAgo);
  const accesses: StoredAccess[] = [];

  for (const role of roles) {
    if (role.isOwner) role.permissions.push(...permissions);
  }
  roles.push({
    id: supportRoleId,
    name: "Dukungan",
    isOwner: false,
    permissions,
    createdAt: at("2026-10-01T09:00"),
  });
  staff.push(supportStaff);
  shops.push(makeShop(at));
  invoices.push(...makeInvoices(at));

  const nameOf = (staffId: string) =>
    staff.find(({ id }) => id === staffId)?.name ?? "";

  function write(
    action: string,
    tenantId: string,
    details: PlatformAuditEntry["details"],
    /** Null for the owner of the shop. */
    staffId: string | null,
  ) {
    log.unshift({
      id: crypto.randomUUID(),
      at: now().toISOString(),
      actorKind: staffId === null ? "shop" : "staff",
      actorStaffId: staffId,
      actorName: staffId === null ? shopOwner.name : nameOf(staffId),
      action,
      tenantId,
      tenantName: shops.find(({ id }) => id === tenantId)?.name ?? null,
      invoiceNumber: null,
      details,
    });
  }

  function stateOf(access: StoredAccess): PlatformSupportAccess["state"] {
    if (access.isRefused) return "refused";
    if (access.expiresAt === null) return "waiting";
    const isOver =
      access.endedByShopAt !== null ||
      Date.parse(access.expiresAt) <= now().getTime();
    return isOver ? "ended" : "running";
  }

  function latestAccess(tenantId: string, staffId: string) {
    return accesses.findLast(
      (access) => access.tenantId === tenantId && access.staffId === staffId,
    );
  }

  function shownAccess(access: StoredAccess): PlatformSupportAccess {
    const {
      tenantId: _tenant,
      staffId: _staff,
      isRefused: _,
      ...rest
    } = access;
    return { ...rest, state: stateOf(access) };
  }

  function ask({
    staffId = supportStaff.id,
    tenantId = SHOP_ID,
    id = crypto.randomUUID(),
    reason = REASON,
  }: {
    staffId?: string;
    tenantId?: string;
    id?: string;
    reason?: string;
  } = {}) {
    const access: StoredAccess = {
      id,
      tenantId,
      staffId,
      reason,
      requestedAt: now().toISOString(),
      answeredAt: null,
      expiresAt: null,
      endedByShopAt: null,
      isRefused: false,
    };
    accesses.push(access);
    write("support_access.request", tenantId, { reason }, staffId);
    return access;
  }

  /** Asked now, unless a request in this state is there already. */
  function requestIn(
    state: PlatformSupportAccess["state"],
    staffId: string,
  ): StoredAccess {
    const last = latestAccess(SHOP_ID, staffId);
    if (last && stateOf(last) === state) return last;
    return state === "running" ? allow(staffId) : ask({ staffId });
  }

  function allow(staffId = supportStaff.id) {
    const access = requestIn("waiting", staffId);
    access.answeredAt = now().toISOString();
    access.expiresAt = new Date(now().getTime() + DAY).toISOString();
    const { expiresAt } = access;
    const details = { staffName: nameOf(staffId), expiresAt };
    write("support_access.allow", SHOP_ID, details, null);
    return access;
  }

  function refuse(staffId = supportStaff.id) {
    const access = requestIn("waiting", staffId);
    access.answeredAt = now().toISOString();
    access.isRefused = true;
    const details = { staffName: nameOf(staffId) };
    write("support_access.refuse", SHOP_ID, details, null);
  }

  function end(staffId = supportStaff.id) {
    requestIn("running", staffId).endedByShopAt = now().toISOString();
    const details = { staffName: nameOf(staffId) };
    write("support_access.end", SHOP_ID, details, null);
  }

  /** As if the 24 hours were over. */
  function expire(staffId = supportStaff.id) {
    requestIn("running", staffId).expiresAt = now().toISOString();
  }

  /** The caller, or why they get nothing of this shop. */
  function callerWith(
    permission: Permission,
    request: Request,
    tenantId: unknown,
  ): PlatformSession | Response {
    const session = readSession(request);
    if (!session) return fail(401, "E-110006");
    if (!session.permissions.includes(permission)) {
      return fail(403, "E-110011");
    }
    const isKnown = shops.some(({ id }) => id === tenantId);
    return isKnown ? session : fail(404, "E-700011");
  }

  /** The same for a read of the sales. */
  function readerOf(
    request: Request,
    tenantId: unknown,
  ): PlatformSession | Response {
    const caller = callerWith("support-access.request", request, tenantId);
    if (caller instanceof Response) return caller;
    const access = latestAccess(String(tenantId), caller.staffId);
    return access && stateOf(access) === "running"
      ? caller
      : fail(403, "E-700030");
  }

  const outletName = (id: string | null) =>
    Object.values(outlets).find((outlet) => outlet.id === id)?.name ?? null;
  const isFirstPage = (url: URL) => !url.searchParams.has("cursor");
  const TENANT = "*/api/platform/tenants/:tenantId";

  const handlers = [
    http.get(`${TENANT}/tills`, ({ params, request }) => {
      const caller = callerWith("tills.view", request, params.tenantId);
      if (caller instanceof Response) return caller;
      return ok(params.tenantId === SHOP_ID ? tills : []);
    }),
    http.get(
      `${TENANT}/tills/:deviceId/failed-operations`,
      ({ params, request }) => {
        const caller = callerWith("tills.view", request, params.tenantId);
        if (caller instanceof Response) return caller;
        const isKnown =
          params.tenantId === SHOP_ID &&
          tills.some(({ id }) => id === params.deviceId);
        if (!isKnown) return fail(404, "E-170001");
        const rows = failures.filter(
          ({ deviceId }) => deviceId === params.deviceId,
        );
        return page(rows.map(withoutContent), request);
      },
    ),

    http.get(`${TENANT}/support-access`, ({ params, request }) => {
      const caller = callerWith(
        "support-access.request",
        request,
        params.tenantId,
      );
      if (caller instanceof Response) return caller;
      const access = latestAccess(String(params.tenantId), caller.staffId);
      return ok(access ? shownAccess(access) : null);
    }),
    http.post(`${TENANT}/support-access`, async ({ params, request }) => {
      const caller = callerWith(
        "support-access.request",
        request,
        params.tenantId,
      );
      if (caller instanceof Response) return caller;
      const { id, reason } = (await request.json()) as {
        id: string;
        reason: string;
      };
      if (
        reason.trim() !== reason ||
        reason === "" ||
        [...reason].length > 200
      ) {
        return fail(400, "E-100005");
      }
      const repeated = accesses.find((access) => access.id === id);
      if (repeated) {
        return repeated.reason === reason
          ? ok(shownAccess(repeated))
          : fail(409, "E-100009");
      }
      const last = latestAccess(String(params.tenantId), caller.staffId);
      if (last && ["waiting", "running"].includes(stateOf(last))) {
        return fail(409, "E-700031");
      }
      const access = ask({
        staffId: caller.staffId,
        tenantId: String(params.tenantId),
        id,
        reason,
      });
      return ok(shownAccess(access), { status: 201 });
    }),

    http.get(`${TENANT}/support-access/sales`, ({ params, request }) => {
      const reader = readerOf(request, params.tenantId);
      if (reader instanceof Response) return reader;
      const url = new URL(request.url);
      const outletId = url.searchParams.get("outletId");
      const from = url.searchParams.get("businessDateFrom") ?? "";
      const to = url.searchParams.get("businessDateTo") ?? dateInWib(now());
      if (isFirstPage(url)) {
        const details = {
          outletName: outletName(outletId),
          businessDateFrom: from,
          businessDateTo: to,
        };
        write("support_access.list_sales", SHOP_ID, details, reader.staffId);
      }
      const rows = sales.filter(
        (sale) =>
          (outletId === null || sale.outletId === outletId) &&
          sale.businessDate >= from &&
          sale.businessDate <= to,
      );
      return page(rows.map(summaryOf), request);
    }),
    http.get(
      `${TENANT}/support-access/sales/:saleId`,
      ({ params, request }) => {
        const reader = readerOf(request, params.tenantId);
        if (reader instanceof Response) return reader;
        const sale = sales.find(({ id }) => id === params.saleId);
        if (!sale) return fail(404, "E-400001");
        const { receiptNumber } = sale;
        write(
          "support_access.open_sale",
          SHOP_ID,
          { receiptNumber },
          reader.staffId,
        );
        return ok(sale);
      },
    ),
    http.get(
      `${TENANT}/support-access/failed-operations`,
      ({ params, request }) => {
        const reader = readerOf(request, params.tenantId);
        if (reader instanceof Response) return reader;
        const url = new URL(request.url);
        const outletId = url.searchParams.get("outletId");
        if (isFirstPage(url)) {
          write(
            "support_access.list_failed_operations",
            SHOP_ID,
            { outletName: outletName(outletId) },
            reader.staffId,
          );
        }
        const rows = failures.filter(
          (operation) => outletId === null || operation.outletId === outletId,
        );
        return page(rows.map(withoutContent), request);
      },
    ),
    http.get(
      `${TENANT}/support-access/failed-operations/:operationId`,
      ({ params, request }) => {
        const reader = readerOf(request, params.tenantId);
        if (reader instanceof Response) return reader;
        const operation = failures.find(({ id }) => id === params.operationId);
        if (!operation) return fail(404, "E-700032");
        const { errorCode, deviceName, outletName: outlet } = operation;
        write(
          "support_access.open_failed_operation",
          SHOP_ID,
          { errorCode, deviceName, outletName: outlet },
          reader.staffId,
        );
        return ok(operation);
      },
    ),

    // Not a part of the proposal. These addresses do in one press what happens
    // outside the console, and lead to the page that shows it.
    http.get("*/api/draft/support/:step", ({ params, request }) => {
      const session = readSession(request);
      // The page there asks to sign in.
      if (!session) return leadTo(SHOP);
      const { staffId } = session;
      const steps: Record<string, () => string> = {
        close: () => (accesses.splice(0), SHOP),
        ask: () => (requestIn("waiting", staffId), SHOP),
        refuse: () => (refuse(staffId), SHOP),
        allow: () => (requestIn("running", staffId), SHOP),
        end: () => (end(staffId), `${SHOP}/sales`),
        expire: () => (expire(staffId), `${SHOP}/sales`),
      };
      const step = steps[String(params.step)];
      if (!step) return fail(404, "E-100002");
      return leadTo(step());
    }),
  ];

  return {
    handlers,
    allHandlers: [...handlers, ...exampleHandlers],
    log,
    ask,
    allow,
    refuse,
    end,
  };
}

type DaysAgo = (days: number, clock?: string) => string;
type MinutesAgo = (minutes: number) => string;

function makeShop(at: Example["at"]): Example["shops"][number] {
  return {
    id: SHOP_ID,
    name: "Kopi Senja",
    createdAt: at("2026-10-02T10:00"),
    subscription: {
      status: {
        state: "active",
        sellingAllowed: true,
        stateEndsAt: at("2027-01-01T00:00"),
        changedAt: at("2026-12-01T00:00"),
        suspendedAt: null,
      },
      billingInterval: "monthly",
      trialEndsAt: at("2026-11-01T00:00"),
      currentPeriodStart: at("2026-12-01T00:00"),
      currentPeriodEnd: at("2027-01-01T00:00"),
      graceEndsAt: null,
      deletionScheduledAt: null,
      billableOutlets: 4,
    },
    outlets: Object.values(outlets),
    owners: [shopOwner],
    lastExtension: null,
    suspension: null,
  };
}

/** The paid month and the next one, which is issued and open. */
function makeInvoices(at: Example["at"]): Example["invoices"] {
  const invoice = {
    tenantId: SHOP_ID,
    buyerName: "Kopi Senja",
    billingInterval: "monthly",
    total: 796_000,
  } as const;
  return [
    {
      ...invoice,
      id: uuid(0x422),
      number: "INV-100112",
      status: "open",
      issuedAt: at("2026-12-18T10:00"),
      periodStart: at("2027-01-01T00:00"),
      periodEnd: at("2027-02-01T00:00"),
      dueAt: at("2027-01-01T00:00"),
      paidAt: null,
      paymentReference: null,
    },
    {
      ...invoice,
      id: uuid(0x421),
      number: "INV-100094",
      status: "paid",
      issuedAt: at("2026-11-17T10:00"),
      periodStart: at("2026-12-01T00:00"),
      periodEnd: at("2027-01-01T00:00"),
      dueAt: at("2026-12-01T00:00"),
      paidAt: at("2026-11-28T00:00"),
      paymentReference: "BCA 1212 0117",
    },
  ];
}

const tillId = (outlet: OutletKey, letter = "A") =>
  uuid(
    0x120 + Object.keys(outlets).indexOf(outlet) * 2 + (letter === "A" ? 0 : 1),
  );

function makeTills(minutesAgo: MinutesAgo, daysAgo: DaysAgo): PlatformTill[] {
  const till = (
    outlet: OutletKey,
    letter: string,
    lastContactAt: string,
    changes: Partial<PlatformTill> = {},
  ): PlatformTill => ({
    id: tillId(outlet, letter),
    name: `Kasir ${letter}`,
    outletId: outlets[outlet].id,
    outletName: outlets[outlet].name,
    state: "active",
    lastContactAt,
    locksAt: new Date(Date.parse(lastContactAt) + 7 * DAY).toISOString(),
    failedOperationCount: 0,
    ...changes,
  });
  return [
    till("bintaro", "A", minutesAgo(50)),
    till("kemang", "A", daysAgo(4, "21:10"), { failedOperationCount: 3 }),
    till("sudirman", "A", minutesAgo(12)),
    till("sudirman", "B", minutesAgo(35)),
    till("tebet", "A", daysAgo(9, "20:45"), { state: "locked" }),
  ];
}

function cash(n: number, amount: number, tenderedAmount: number): SaleTender {
  return {
    id: uuid(n),
    tenderId: uuid(0x501),
    kind: "cash",
    name: "Tunai",
    amount,
    tenderedAmount,
    referenceNumber: null,
  };
}

function makeFailures(daysAgo: DaysAgo): PlatformFailedOperationDetail[] {
  const base = {
    deviceId: tillId("kemang"),
    deviceName: "Kasir A",
    outletId: outlets.kemang.id,
    outletName: outlets.kemang.name,
  };
  return [
    {
      ...base,
      id: uuid(0x601),
      failedAt: daysAgo(4, "21:08"),
      errorCode: "E-200003",
      type: "sale.create",
      totalAmount: 48_000,
      tenders: [cash(0x611, 48_000, 50_000)],
      changeAmount: 2_000,
      staffName: "Dewi Lestari",
      problemField: "saleCreate.lines.0.quantity",
    },
    {
      ...base,
      id: uuid(0x602),
      failedAt: daysAgo(4, "20:41"),
      errorCode: "E-200003",
      type: "sale.create",
      totalAmount: null,
      tenders: [],
      changeAmount: null,
      staffName: "Dewi Lestari",
      problemField: "saleCreate.totalAmount",
    },
    {
      ...base,
      id: uuid(0x603),
      failedAt: daysAgo(5, "21:32"),
      errorCode: "E-200002",
      type: "sale.hold",
      totalAmount: null,
      tenders: [],
      changeAmount: null,
      staffName: null,
      problemField: null,
    },
  ];
}

function withoutContent({
  id,
  deviceId,
  deviceName,
  outletId,
  outletName,
  failedAt,
  errorCode,
}: PlatformFailedOperationDetail): PlatformFailedOperation {
  return {
    id,
    deviceId,
    deviceName,
    outletId,
    outletName,
    failedAt,
    errorCode,
  };
}

type SaleSpec = {
  outlet: OutletKey;
  number: number;
  soldAt: string;
  lines: [quantity: number, itemName: string, unitPrice: number][];
  kind: SaleTender["kind"];
  tendered?: number;
  refunded?: number;
};

const cashiers: Record<OutletKey, string> = {
  bintaro: "Yoga Saputra",
  kemang: "Dewi Lestari",
  sudirman: "Sari Dewi",
  tebet: "Bayu Nugroho",
};
const receiptPrefix: Record<OutletKey, string> = {
  bintaro: "BTR",
  kemang: "KMG",
  sudirman: "SDR",
  tebet: "TBT",
};

/** Newest first, as the API lists them. */
function makeSales(minutesAgo: MinutesAgo, daysAgo: DaysAgo): Sale[] {
  const recent: SaleSpec[] = [
    {
      outlet: "sudirman",
      number: 418,
      soldAt: minutesAgo(19),
      lines: [
        [2, "Es Kopi Susu Gula Aren", 22_000],
        [1, "Americano", 18_000],
      ],
      kind: "cash",
      tendered: 100_000,
    },
    {
      outlet: "bintaro",
      number: 211,
      soldAt: minutesAgo(52),
      lines: [[2, "Kopi Susu", 24_000]],
      kind: "static_qris",
    },
    {
      outlet: "sudirman",
      number: 417,
      soldAt: minutesAgo(60),
      lines: [
        [4, "Es Kopi Susu Gula Aren", 22_000],
        [1, "Roti Bakar", 30_000],
      ],
      kind: "edc_card",
    },
    {
      outlet: "sudirman",
      number: 416,
      soldAt: minutesAgo(88),
      lines: [[2, "Americano", 18_000]],
      kind: "cash",
      refunded: 18_000,
    },
    {
      outlet: "bintaro",
      number: 210,
      soldAt: minutesAgo(103),
      lines: [
        [3, "Kopi Susu", 24_000],
        [1, "Donat", 12_000],
      ],
      kind: "bank_transfer",
    },
  ];
  // Enough for a second page of the last 30 days.
  const older = Array.from({ length: 60 }, (_, n): SaleSpec => {
    const isBintaro = n % 3 === 0;
    return {
      outlet: isBintaro ? "bintaro" : "sudirman",
      number: (isBintaro ? 209 : 415) - n,
      soldAt: daysAgo(1 + Math.floor(n / 6), `${20 - (n % 6)}:15`),
      lines: [[1 + (n % 3), "Americano", 18_000]],
      kind: n % 2 === 0 ? "cash" : "static_qris",
    };
  });
  return [...recent, ...older].map(makeSale);
}

function makeSale(spec: SaleSpec, index: number): Sale {
  const { outlet, number, soldAt, kind, refunded = 0 } = spec;
  const total = spec.lines.reduce((sum, [q, , price]) => sum + q * price, 0);
  const tendered = kind === "cash" ? (spec.tendered ?? total) : null;
  const staffId = uuid(0x700 + Object.keys(outlets).indexOf(outlet));
  const id = uuid(0x1000 + index * 0x10);
  const businessDate = dateInWib(new Date(soldAt));
  return {
    id,
    shiftId: uuid(0x800),
    staffId,
    staffName: cashiers[outlet],
    soldAt,
    receivedAt: new Date(Date.parse(soldAt) + MINUTE).toISOString(),
    orderNumber: `A-${String(number % 100).padStart(3, "0")}`,
    receiptNumber: `${receiptPrefix[outlet]}-A-${String(number).padStart(6, "0")}`,
    orderNote: null,
    lines: spec.lines.map(([quantity, itemName, price], line) => ({
      id: uuid(0x1001 + index * 0x10 + line),
      position: line + 1,
      itemId: uuid(0x900 + line),
      itemName,
      barcode: null,
      recipeVersionId: null,
      quantity,
      listUnitPrice: price,
      modifiers: [],
      note: null,
      taxRatePercent: null,
      lineAmount: quantity * price,
      discounts: [],
      netAmount: quantity * price,
      totalAmount: quantity * price,
      isPassThrough: false,
      costAmount: null,
      refundedQuantity: line === 0 && refunded > 0 ? 1 : 0,
      refundedAmount: line === 0 ? refunded : 0,
    })),
    isTaxInclusive: false,
    taxes: [],
    itemsAmount: total,
    discountAmount: 0,
    taxAmount: 0,
    totalAmount: total,
    tenders: [
      {
        ...cash(0x1008 + index * 0x10, total, total),
        kind,
        tenderedAmount: tendered,
      },
    ],
    changeAmount: tendered === null ? 0 : tendered - total,
    outletId: outlets[outlet].id,
    deviceId: tillId(outlet),
    deviceName: "Kasir A",
    businessDate,
    status: refunded > 0 ? "partially_refunded" : "paid",
    flags: [],
    refunds:
      refunded > 0
        ? [
            {
              id: uuid(0x1009 + index * 0x10),
              saleId: id,
              outletId: outlets[outlet].id,
              businessDate,
              createdAt: soldAt,
              reason: "customer_returned",
              tenderId: uuid(0x501),
              tenderName: "Tunai",
              kind: "cash",
              totalAmount: refunded,
              taxAmount: 0,
              staffId,
              staffName: cashiers[outlet],
              flags: [],
            },
          ]
        : [],
  };
}

function summaryOf(sale: Sale): SaleSummary {
  return {
    id: sale.id,
    shiftId: sale.shiftId,
    staffId: sale.staffId,
    staffName: sale.staffName,
    soldAt: sale.soldAt,
    orderNumber: sale.orderNumber,
    receiptNumber: sale.receiptNumber,
    discountAmount: sale.discountAmount,
    taxAmount: sale.taxAmount,
    totalAmount: sale.totalAmount,
    tenders: sale.tenders.map(({ tenderId, kind, name, amount }) => ({
      tenderId,
      kind,
      name,
      amount,
    })),
    outletId: sale.outletId,
    deviceId: sale.deviceId,
    deviceName: sale.deviceName,
    businessDate: sale.businessDate,
    status: sale.status,
    flags: sale.flags,
  };
}

export const { handlers } = addSupport(example);
