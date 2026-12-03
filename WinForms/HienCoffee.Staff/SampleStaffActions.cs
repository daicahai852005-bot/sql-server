
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed partial class SampleOperations
    {
        private List<StaffPreviewTable> staffPreviewTables;
        private List<StaffPreviewTable> StaffPreviewTables =>
            staffPreviewTables ?? (staffPreviewTables = CreateStaffTables());

        internal SqlTable[] StaffTables()
        {
            DateTime now = DateTime.UtcNow;
            return StaffPreviewTables.Select(table =>
            {
                var open = Orders.Where(order => order.Table == table.OrderCode && IsInProgress(order)).ToArray();
                return new SqlTable
                {
                    Id = table.Id, Code = table.Code, Active = table.Active,
                    SessionId = table.SessionId,
                    SessionStatus = table.ExpiresAt == null ? "closed" : table.ExpiresAt > now ? "open" : "expired",
                    ExpiresAt = table.ExpiresAt?.ToString("o", CultureInfo.InvariantCulture),
                    PendingOrders = open.Count(order => order.Status == Pending),
                    ActiveOrders = open.Count(order => order.Status != Pending)
                };
            }).OrderBy(table => table.Code, StringComparer.OrdinalIgnoreCase).ToArray();
        }

        private static List<StaffPreviewTable> CreateStaffTables()
        {
            DateTime now = DateTime.UtcNow;
            return Enumerable.Range(1, 10).Select(index =>
            {
                var table = new StaffPreviewTable("B" + index.ToString("00", CultureInfo.InvariantCulture), index != 6);
                if (index >= 2 && index <= 5)
                {
                    table.SessionId = Guid.NewGuid().ToString();
                    table.ExpiresAt = index == 5 ? now.AddMinutes(-15) : now.AddHours(3);
                }
                return table;
            }).ToList();
        }

        private static bool IsInProgress(PreviewOrder order) => order.Status != Completed && order.Status != CancelOrder;

        internal SqlQr EditStaffSession(SqlTable selected, bool close)
        {
            var table = StaffPreviewTables.Single(item => item.Id == selected.Id);
            if (!table.Active || (table.ExpiresAt.HasValue && selected.PendingOrders + selected.ActiveOrders > 0))
                throw new InvalidOperationException("Chỉ đổi phiên của bàn đang hoạt động và không vướng đơn trong phiên.");

            if (close)
            {
                CloseStaffSession(table);
                return null;
            }

            table.ExpiresAt = DateTime.UtcNow.AddHours(4);
            table.SessionId = Guid.NewGuid().ToString();
            return new SqlQr { Code = table.Code, Url = "HIEN-DEMO:" + table.Code + ":" + table.SessionId,
                ExpiresAt = table.ExpiresAt.Value.ToString("o", CultureInfo.InvariantCulture) };
        }

        private static void CloseStaffSession(StaffPreviewTable table)
        {
            table.ExpiresAt = null;
            table.SessionId = null;
        }

        internal SqlOrderRow[] StaffOrderRows() => Orders.Select(StaffOrderView).ToArray();

        internal SqlOrderRow StaffOrderDetails(string id) => StaffOrderView(Orders.Single(order => order.Code == id));

        private SqlOrderRow StaffOrderView(PreviewOrder order)
        {
            var table = StaffPreviewTables.FirstOrDefault(item => item.OrderCode == order.Table);
            var invoice = StaffEntries(Invoice).FirstOrDefault(item => item.Order == order);
            return new SqlOrderRow
            {
                Id = order.Code, Code = order.Code, Table = table?.Code ?? order.Table,
                Total = StaffNumber(order.Total), CreatedAt = StaffTime(order.CreatedAt),
                Status = StaffOrderStatuses[order.Status],
                PaymentStatus = order.Refunded > 0 ? (order.Refunded == order.Collected ? "REFUNDED" : "PARTIALLY_REFUNDED") :
                    order.Collected > 0 ? "PAID" : "UNPAID",
                Invoice = invoice == null ? null : new SqlInvoice { Code = invoice.Code,
                    Total = StaffNumber(invoice.Amount), IssuedAt = StaffTime(invoice.At) },
                Lines = order.Lines.Select(line => new SqlLine
                {
                    Name = line.Name, Variant = line.Options, Note = line.Note,
                    Quantity = line.Quantity, LineTotal = StaffNumber(line.Total)
                }).ToArray()
            };
        }

        private static readonly Dictionary<string, string> StaffOrderStatuses = new Dictionary<string, string>
        {
            [Pending] = "PENDING", [Accepted] = "ACCEPTED", [Preparing] = "PREPARING", [Ready] = "READY",
            [Served] = "SERVED", [Completed] = "COMPLETED", [CancelOrder] = "CANCELLED"
        };

        internal void OpenStaffOrderAction(IWin32Window owner, string id, params string[] labels)
        {
            PreviewOrder order = Orders.Single(item => item.Code == id);
            var action = OrderActions(order).FirstOrDefault(item => labels.Contains(item.Label));
            if (action == null) throw new InvalidOperationException("Thao tác chưa khả dụng cho trạng thái đơn này.");
            action.Execute(owner);
        }

        internal void OpenStaffEditor(IWin32Window owner, string key, object selected, string[] displayed)
        {
            switch (key)
            {
                case "categories":
                    EditStaffCategory(owner, selected as MenuCategory);
                    return;
                case "menu":
                    EditStaffProduct(owner, selected as MenuProduct);
                    return;
                case "options":
                    EditStaffOption(owner, selected as StaffOption, displayed);
                    return;
                case "tables":
                    EditStaffTable(owner, selected as SqlTable);
                    return;
                case "recipes":
                    EditStaffRecipe(owner, selected as RecipeChoice);
                    return;
                case "inventory":
                    SampleDialogs.Open(owner, IngredientForm(selected as Ingredient));
                    return;
                case "stock-count":
                    SampleDialogs.Open(owner, CountForm((Ingredient)selected));
                    return;
                case "suppliers":
                    SampleDialogs.Open(owner, SupplierForm(selected as Supplier));
                    return;
                case "purchase-draft":
                    SampleDialogs.Open(owner, PurchaseForm(null));
                    return;
                case "purchase-post":
                case "purchase-cancel":
                    var action = PurchaseActions((Purchase)selected).FirstOrDefault(item =>
                        item.Label == (key == "purchase-post" ? "Ghi sổ nhập kho" : "Hủy phiếu nháp"));
                    if (action == null) throw new InvalidOperationException("Thao tác chỉ dùng cho phiếu nháp.");
                    action.Execute(owner);
                    return;
                case "expense":
                    SampleDialogs.Open(owner, ExpenseForm());
                    return;
                case "disbursement":
                    SampleDialogs.Open(owner, DisbursementForm((selected as AccountingEntry)?.Code));
                    return;
            }
            throw new InvalidOperationException("Chưa có thao tác mẫu cho mục này.");
        }

        private void EditStaffCategory(IWin32Window owner, MenuCategory selected)
        {
            var names = catalog.Categories.Where(item => item != selected).Select(item => item.Name);
            using (var editor = new CategoryEditorForm(selected?.Name, selected?.Active ?? true, names))
            {
                if (editor.ShowDialog(owner) != DialogResult.OK) return;
                var category = selected ?? new MenuCategory(editor.CategoryName);
                category.Name = editor.CategoryName;
                category.Active = editor.IsCategoryActive;
                if (selected == null) catalog.Categories.Add(category);
            }
        }

        private void EditStaffProduct(IWin32Window owner, MenuProduct selected)
        {
            using (var editor = new ProductEditorForm(catalog, selected))
            {
                if (editor.ShowDialog(owner) != DialogResult.OK) return;
                if (selected == null) catalog.Products.Add(editor.SavedProduct);
                else catalog.Products[catalog.Products.IndexOf(selected)] = editor.SavedProduct;
            }
        }

        private void EditStaffTable(IWin32Window owner, SqlTable row)
        {
            var selected = row == null ? null : StaffPreviewTables.Single(item => item.Id == row.Id);
            var codes = StaffPreviewTables.Where(item => item != selected).Select(item => item.Code);
            bool hasOrders = row != null && row.PendingOrders + row.ActiveOrders > 0;
            using (var editor = new TableEditorForm(selected?.Code, selected?.Active ?? true, hasOrders, codes))
            {
                if (editor.ShowDialog(owner) != DialogResult.OK) return;
                var table = selected ?? new StaffPreviewTable(editor.TableCode, editor.IsTableActive);
                table.Code = editor.TableCode;
                table.Active = editor.IsTableActive;
                if (!table.Active) CloseStaffSession(table);
                if (selected == null) StaffPreviewTables.Add(table);
            }
        }

        private void EditStaffOption(IWin32Window owner, StaffOption selected, string[] displayed)
        {
            var data = SqlStaffEditors.Show(owner, "options", displayed, preview: true);
            if (data == null) return;
            string name = (string)data["name"];
            if (name.Length == 0 || !long.TryParse((string)data["price"], NumberStyles.None, CultureInfo.InvariantCulture, out long price))
                throw new InvalidOperationException("Nhập tên và phụ thu là số nguyên VND không âm.");

            string productName = (string)data["product"];
            var products = catalog.Products.Where(item => MenuPreviewCatalog.NameComparer.Equals(item.Name, productName)).ToList();
            bool topping = (string)data["kind"] == "topping";
            var product = !topping && selected != null ? selected.Product : products.Count == 1 ? products[0] : null;
            if (product == null && (!topping || productName.Length > 0))
                throw new InvalidOperationException("Chọn một tên đồ uống xác định trong thực đơn mẫu.");

            var options = topping ? catalog.Toppings : product.Sizes;
            if (options.Any(item => item != selected?.Option && MenuPreviewCatalog.NameComparer.Equals(item.Name, name)))
                throw new InvalidOperationException("Tên tùy chọn đã tồn tại.");

            var option = selected?.Option ?? new MenuOption(name, price);
            option.Name = name;
            option.Price = price;
            option.Active = (bool)data["active"];
            if (selected == null) options.Add(option);
            if (topping && product != null && !product.Toppings.Contains(option)) product.Toppings.Add(option);
        }

        private void EditStaffRecipe(IWin32Window owner, RecipeChoice selected)
        {
            if (selected == null)
            {
                var choices = StaffRecipeChoices().ToLookup(row => row.Name + " · " + row.Variant);
                string[] names = choices.Select(group => group.Key).ToArray();
                if (names.Length == 0) throw new InvalidOperationException("Thêm món hoặc topping trước khi lập định lượng.");
                bool accepted = SampleDialogs.Open(owner, new SampleForm("Lưu định lượng", "Chọn món hoặc topping trong thực đơn mẫu.")
                {
                    Fields = new[] { Choice("Món hoặc topping", names[0], names) },
                    SaveLabel = "Chọn",
                    Save = values =>
                    {
                        var matches = choices[values.Fields[0]].ToArray();
                        if (matches.Length != 1) return "Tên bị trùng. Vui lòng chọn dòng công thức hoặc đổi tên món.";
                        selected = matches[0];
                        return null;
                    }
                });
                if (!accepted) return;
            }
            SampleDialogs.Open(owner, RecipeForm(selected));
        }

        private sealed class StaffPreviewTable
        {
            public StaffPreviewTable(string code, bool active)
            {
                Code = OrderCode = code;
                Active = active;
            }

            public string Id { get; } = Guid.NewGuid().ToString();
            public string OrderCode { get; }
            public string Code { get; set; }
            public bool Active { get; set; }
            public string SessionId { get; set; }
            public DateTime? ExpiresAt { get; set; }
        }
    }
}
