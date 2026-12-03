
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace HienCoffee.Staff
{
    internal sealed partial class SampleOperations
    {
        internal SqlDisplayPage StaffRecords(string key)
        {
            switch (key)
            {
                case "dashboard":
                    return StaffPage("Chỉ số|Giá trị", new[]
                    {
                        new[] { "Đơn đang xử lý", StaffNumber(Orders.Count(order => IsInProgress(order))) },
                        new[] { "Đơn hoàn thành", StaffNumber(Orders.Count(order => order.Status == Completed)) },
                        new[] { "Phiên QR đang mở", StaffNumber(StaffTables().Count(table => table.SessionStatus == "open")) },
                        new[] { "Nguyên liệu chạm ngưỡng", StaffNumber(ingredients.Count(item => item.Active && item.Available <= item.Threshold)) }
                    }, row => row);

                case "categories":
                    return StaffPage("Tên danh mục|Trạng thái", catalog.Categories, entry =>
                        new[] { entry.Name, StaffActive(entry.Active) });

                case "menu":
                    return StaffPage("Danh mục|Đồ uống|Giá bán (₫)|Trạng thái|Mô tả", catalog.Products, item =>
                        new[] { item.Category.Name, item.Name, StaffNumber(item.Price),
                            !item.Active ? "Ngừng" : item.Available ? "Đang phục vụ" : "Tạm hết", item.Description });

                case "options":
                    var sizes = catalog.Products.SelectMany(product => product.Sizes.Select(option => new StaffOption(product, option, false)));
                    var toppings = catalog.Toppings.SelectMany(option =>
                        catalog.Products.Where(product => product.Toppings.Contains(option)).DefaultIfEmpty()
                            .Select(product => new StaffOption(product, option, true)));
                    return StaffPage("Loại|Món|Tên|Phụ thu (₫)|Trạng thái", sizes.Concat(toppings), item =>
                        new[] { item.IsTopping ? "Topping" : "Kích cỡ", item.Product?.Name, item.Option.Name,
                            StaffNumber(item.Option.Price), StaffActive(item.Option.Active) });

                case "recipes":
                    var choices = StaffRecipeChoices().SelectMany(choice =>
                        choice.Recipe.Lines.Select(line => new { Choice = choice, Line = line }));
                    return StaffPage("Món|Kích cỡ|Phiên bản|Nguyên liệu|Định lượng|Đơn vị", choices, item =>
                        new[] { item.Choice.Name, item.Choice.Variant, StaffNumber(item.Choice.Recipe.Version),
                            item.Line.Item.Name, StaffNumber(item.Line.Quantity), item.Line.Item.Unit }, item => item.Choice);

                case "inventory":
                    return StaffPage("Mã|Nguyên liệu|Đơn vị|Tồn thực tế|Đang giữ|Khả dụng|Bình quân (₫)|Ngưỡng|Trạng thái", ingredients,
                        item => new[] { item.Code, item.Name, item.Unit, StaffNumber(item.OnHand), StaffNumber(item.Reserved),
                            StaffNumber(item.Available), StaffNumber(item.Cost), StaffNumber(item.Threshold), StaffActive(item.Active) });

                case "reconciliation":
                    return StaffPage("Mã|Nguyên liệu|Theo sổ|Tồn thực tế|Theo đơn|Đang giữ|Đối chiếu", ingredients, item =>
                    {
                        decimal balance = MovementQuantity(item, In) + MovementQuantity(item, Out) + MovementQuantity(item, Adjustment);
                        decimal held = holds.Values.SelectMany(lines => lines).Where(line => line.Item == item).Sum(line => line.Quantity);
                        return new[] { item.Code, item.Name, StaffNumber(balance), StaffNumber(item.OnHand),
                            StaffNumber(held), StaffNumber(item.Reserved),
                            item.OnHand == balance && item.Reserved == held ? "Khớp" : "Chênh lệch" };
                    });

                case "suppliers":
                    return StaffPage("Mã|Nhà cung cấp|Điện thoại|Địa chỉ|Trạng thái", suppliers,
                        item => new[] { item.Code, item.Name, item.Phone, item.Address, StaffActive(item.Active) });

                case "purchases":
                    return StaffPage("Mã phiếu|Nhà cung cấp|Trạng thái|Tổng tiền (₫)|Thời điểm ghi sổ", purchases.AsEnumerable().Reverse(),
                        item => new[] { item.Code, item.Supplier.Name, item.Status, StaffNumber(item.Total), StaffTime(item.PostedAt) });

                case "movements":
                    return StaffPage("Nguồn|Nguyên liệu|Loại|Lượng|Đơn giá (₫)|Thành tiền (₫)|Thời điểm",
                        movements.OrderByDescending(item => item.At), item => new[] { item.Code, item.IngredientLabel,
                            item.Type, StaffNumber(item.Quantity), StaffNumber(item.Cost), StaffNumber(item.Value), StaffTime(item.At) });

                case "invoices":
                    return StaffPage("Mã hóa đơn|Mã đơn|Tổng tiền (₫)|Giảm trừ (₫)|Thời điểm",
                        StaffEntries(Invoice), item => new[] { item.Code, item.Order.Code, StaffNumber(item.Amount),
                            StaffNumber(StaffEntries(Rebate).Where(adjustment => adjustment.Order == item.Order).Sum(adjustment => adjustment.Amount)),
                            StaffTime(item.At) });

                case "vouchers":
                    return StaffPage("Mã phiếu|Thu/Chi|Loại|Nguồn|Số tiền (₫)|Thời điểm",
                        StaffEntries(Collected, Refunded, OperatingPayment, SupplierPayment),
                        item => new[] { item.Code, item.Kind == Collected ? "Thu" : "Chi",
                            item.Kind, item.Order?.Code ?? item.Related, StaffNumber(item.Amount), StaffTime(item.At) });

                case "expenses":
                    return StaffPage("Mã chi phí|Nhóm|Diễn giải|Số tiền (₫)|Ngày ghi nhận",
                        StaffEntries(Expense), item =>
                        {
                            var parts = (item.Note ?? "").Split(new[] { " · " }, 2, StringSplitOptions.None);
                            string group = parts.Length > 1 ? parts[0] : item.Kind;
                            return new[] { item.Code, group, parts[parts.Length - 1], StaffNumber(item.Amount), StaffTime(item.At) };
                        });

                case "accounting":
                    var groups = StaffEntries(Revenue, Rebate, Cost, Waste, Expense)
                        .GroupBy(item => new { Day = item.At.Date, Simulated = item.Order?.Simulated == true });
                    return StaffPage("Ngày Việt Nam|Phạm vi|Doanh thu (₫)|Giảm trừ (₫)|Giá vốn (₫)|Hao tổn (₫)|Chi phí (₫)|Lãi sau chi phí (₫)",
                        groups, group =>
                        {
                            long revenue = group.Where(item => item.Kind == Revenue).Sum(item => item.Amount);
                            long rebates = group.Where(item => item.Kind == Rebate).Sum(item => item.Amount);
                            long cost = group.Where(item => item.Kind == Cost).Sum(item => item.Amount);
                            long waste = group.Where(item => item.Kind == Waste).Sum(item => item.Amount);
                            long expense = group.Where(item => item.Kind == Expense).Sum(item => item.Amount);
                            return new[] { group.Key.Day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                                group.Key.Simulated ? "Mô phỏng" : "Thực tế", StaffNumber(revenue), StaffNumber(rebates),
                                StaffNumber(cost), StaffNumber(waste), StaffNumber(expense),
                                StaffNumber(revenue - rebates - cost - waste - expense) };
                        });

                case "employees":
                    var employees = EmployeesPage();
                    return StaffPage(string.Join("|", employees.Columns), employees.Rows(), item => item.Cells);

                default:
                    throw new InvalidOperationException("Chưa có dữ liệu mẫu cho mục này.");
            }
        }

        private sealed class StaffOption
        {
            public StaffOption(MenuProduct product, MenuOption option, bool topping)
            {
                Product = product;
                Option = option;
                IsTopping = topping;
            }

            public MenuProduct Product { get; }
            public MenuOption Option { get; }
            public bool IsTopping { get; }
        }

        private IEnumerable<AccountingEntry> StaffEntries(params string[] kinds) =>
            entries.Where(item => kinds.Contains(item.Kind)).OrderByDescending(item => item.At);

        private IEnumerable<RecipeChoice> StaffRecipeChoices() => ReadRecipes().Select(row => (RecipeChoice)row.Record);

        private static SqlDisplayPage StaffPage<T>(string columns, IEnumerable<T> rows, Func<T, string[]> values,
            Func<T, object> model = null)
        {
            T[] items = rows.ToArray();
            return new SqlDisplayPage
            {
                Columns = columns.Split('|'),
                Values = items.Select(item => values(item).Select(value => string.IsNullOrEmpty(value) ? "—" : value).ToArray()).ToArray(),
                SampleRows = items.Select(item => model == null ? (object)item : model(item)).ToArray()
            };
        }

        private static string StaffActive(bool active) => active ? "Hoạt động" : "Ngừng";
        private static string StaffNumber(decimal value) => value.ToString("0.########", CultureInfo.InvariantCulture);
        private static string StaffTime(DateTime? value) => value.HasValue
            ? new DateTimeOffset(DateTime.SpecifyKind(value.Value, DateTimeKind.Unspecified), TimeSpan.FromHours(7))
                .ToString("o", CultureInfo.InvariantCulture)
            : null;
    }
}
