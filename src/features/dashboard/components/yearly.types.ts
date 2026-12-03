export interface MonthlyData {
  month: string;
  sales: number;
  purchases: number;
  salesCount: number;
  purchasesCount: number;
  salesVat: number;
  purchasesVat: number;
  salesBI: number;
  purchasesBI: number;
}

export interface YearlyTotals {
  totalSales: number;
  totalPurchases: number;
  totalSalesVat: number;
  totalPurchasesVat: number;
}
