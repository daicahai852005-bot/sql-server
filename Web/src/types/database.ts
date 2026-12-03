import type { EmployeeRole } from "@/lib/auth/employee";
import type { AdminCatalog, DiningTable, PublicCatalog, RecipeChoices, ResolvedSession, SessionResult } from "@/lib/catalog/types";
import type { CheckoutResult, CustomerOrder, OrderItemInput, OrderSession } from "@/lib/ordering/model";
import type { EmployeeOrder, OrderFilters, OrderPage, OrderStatus } from "@/lib/ordering/employee-model";
import type { CustomerPaymentResult, PaymentReceipt } from "@/lib/ordering/payment-model";
import type { InventoryAction, InventoryData, InventorySection } from "@/lib/inventory/model";
import type { AccountingFilters, AccountingPage, AccountingSection, DisbursementInput, InvoiceDetail } from "@/lib/accounting/model";

type MenuInput = {
  name: string; active: boolean; available?: boolean; categoryId?: string; productId?: string;
  description?: string; price?: string; image?: string; toppingIds?: string[];
};

export type EmployeeProfile = {
  id: string;
  full_name: string;
  role: EmployeeRole;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: EmployeeProfile;
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: {
      phase5_save_menu: { Args: { p_kind: string; p_id: string | null; p_row: MenuInput }; Returns: string };
      phase5_save_table: { Args: { p_id: string | null; p_code: string; p_active: boolean }; Returns: string };
      phase5_table_session: { Args: { p_table_id: string; p_action: string; p_expected: string | null; p_hash: string | null }; Returns: SessionResult };
      phase5_admin_menu: { Args: Record<never, never>; Returns: AdminCatalog };
      phase5_admin_tables: { Args: Record<never, never>; Returns: DiningTable[] };
      phase5_public_menu: { Args: Record<never, never>; Returns: PublicCatalog };
      phase5_resolve_session: { Args: { p_hash: string }; Returns: ResolvedSession };
      phase6_menu_choices: { Args: Record<never, never>; Returns: RecipeChoices[] };
      phase6_session: { Args: { p_hash: string }; Returns: OrderSession | null };
      phase6_checkout: {
        Args: { p_hash: string; p_session_id: string; p_key: string; p_items: OrderItemInput[]; p_quote: string | null };
        Returns: CheckoutResult;
      };
      phase6_track_order: { Args: { p_hash: string; p_order: string }; Returns: CustomerOrder | null };
      phase6_release_expired: { Args: { p_limit: number }; Returns: number };
      phase7_orders: { Args: OrderFilters; Returns: OrderPage };
      phase7_order_detail: { Args: { p_order: string }; Returns: EmployeeOrder | null };
      phase7_transition: {
        Args: { p_order: string; p_expected: OrderStatus; p_target: OrderStatus; p_reason: string | null };
        Returns: OrderStatus;
      };
      phase8_customer_payment: {
        Args: { p_hash: string; p_order: string; p_key: string | null; p_action: "REQUEST_CASH" | "QR_SUCCESS" | "QR_FAILURE" };
        Returns: CustomerPaymentResult;
      };
      phase8_confirm_cash: { Args: { p_order: string; p_key: string }; Returns: PaymentReceipt };
      phase8_refund: {
        Args: { p_order: string; p_charge: string; p_key: string; p_amount: string;
          p_expected_remaining: string; p_reason: string; p_cancel: boolean };
        Returns: PaymentReceipt;
      };
      phase9_inventory_read: {
        Args: { p_section: InventorySection; p_id: string | null; p_page: number; p_ingredient: string | null };
        Returns: InventoryData[InventorySection];
      };
      phase9_inventory_write: { Args: { p_action: InventoryAction; p_row: Record<string, unknown> }; Returns: string };
      phase10_accounting_read: {
        Args: AccountingFilters & { p_section: AccountingSection };
        Returns: AccountingPage | InvoiceDetail | null;
      };
      phase10_record_expense: {
        Args: { p_key: string; p_category: string; p_amount: string; p_day: string; p_description: string };
        Returns: string;
      };
      phase10_pay_document: {
        Args: { p_key: string; p_kind: DisbursementInput["kind"]; p_code: string; p_amount: string };
        Returns: string;
      };
    };
  };
};
