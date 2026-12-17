import { ValidationError } from "@/errors/http-error.js";
import type {
    MonthlyRecapAggregateRow,
    OrderRecapRepository,
} from "@/repositories/order-recap.repository.js";
import type { RecapQuery } from "@/schemas/services/orders/catering-orders.schema.js";

export const MAX_RECAP_MONTHS = 60;

export interface MonthlyRecapItem {
    month: string;
    orders: number;
    portions: number;
    nominal: string;
    by_meal_period: {
        pagi: number;
        siang: number;
        malam: number;
    };
    by_serving_style: {
        prasmanan: number;
        nasi_kotak: number;
        lainnya: number;
        tidak_disebutkan: number;
    };
}

export interface MonthlyRecapSummary {
    orders: number;
    portions: number;
    nominal: string;
}

export interface MonthlyRecapResponse {
    from: string;
    to: string;
    items: MonthlyRecapItem[];
    summary: MonthlyRecapSummary;
}

export interface OrderRecapUseCase {
    getRecap(query: RecapQuery, ownerId: string): Promise<MonthlyRecapResponse>;
}

/** Menghitung jumlah bulan inklusif pada rentang YYYY-MM. */
export function countRecapMonths(from: string, to: string): number {
    const [fromYear, fromMonth] = from.split("-").map(Number);
    const [toYear, toMonth] = to.split("-").map(Number);
    return (toYear - fromYear) * 12 + (toMonth - fromMonth) + 1;
}

/** Menghasilkan daftar seluruh bulan YYYY-MM inklusif dari `from` sampai `to`. */
export function enumerateRecapMonths(from: string, to: string): string[] {
    if (from > to) return [];

    const [fromYear, fromMonth] = from.split("-").map(Number);
    const [toYear, toMonth] = to.split("-").map(Number);
    const months: string[] = [];

    let year = fromYear;
    let month = fromMonth;

    while (year < toYear || (year === toYear && month <= toMonth)) {
        months.push(`${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`);
        month += 1;
        if (month > 12) {
            month = 1;
            year += 1;
        }
    }

    return months;
}

/** Mengubah baris agregasi DB menjadi respons rekap lengkap dengan bulan kosong bernilai 0. */
export function buildMonthlyRecapResponse(
    from: string,
    to: string,
    rows: readonly MonthlyRecapAggregateRow[],
): MonthlyRecapResponse {
    const byMonth = new Map<string, MonthlyRecapAggregateRow>();
    for (const row of rows) {
        byMonth.set(row.month, row);
    }

    let summaryOrders = 0;
    let summaryPortions = 0;
    let summaryNominal = 0n;

    const items: MonthlyRecapItem[] = enumerateRecapMonths(from, to).map((month) => {
        const row = byMonth.get(month);
        if (!row) {
            return {
                month,
                orders: 0,
                portions: 0,
                nominal: "0",
                by_meal_period: { pagi: 0, siang: 0, malam: 0 },
                by_serving_style: {
                    prasmanan: 0,
                    nasi_kotak: 0,
                    lainnya: 0,
                    tidak_disebutkan: 0,
                },
            };
        }

        summaryOrders += row.orders;
        summaryPortions += row.portions;
        summaryNominal += BigInt(row.nominal);

        return {
            month,
            orders: row.orders,
            portions: row.portions,
            nominal: row.nominal,
            by_meal_period: {
                pagi: row.pagi,
                siang: row.siang,
                malam: row.malam,
            },
            by_serving_style: {
                prasmanan: row.prasmanan,
                nasi_kotak: row.nasi_kotak,
                lainnya: row.lainnya,
                tidak_disebutkan: row.tidak_disebutkan,
            },
        };
    });

    return {
        from,
        to,
        items,
        summary: {
            orders: summaryOrders,
            portions: summaryPortions,
            nominal: summaryNominal.toString(),
        },
    };
}

/** Application use case for monthly catering order recaps. */
export class OrderRecapService implements OrderRecapUseCase {
    constructor(private readonly repository: OrderRecapRepository) {}

    async getRecap(query: RecapQuery, ownerId: string): Promise<MonthlyRecapResponse> {
        if (countRecapMonths(query.from, query.to) > MAX_RECAP_MONTHS) {
            throw new ValidationError([
                {
                    field: "to",
                    message: `Rentang bulan rekap maksimal ${MAX_RECAP_MONTHS} bulan`,
                },
            ]);
        }
        const rows = await this.repository.getMonthlyAggregates(query, ownerId);
        return buildMonthlyRecapResponse(query.from, query.to, rows);
    }
}
