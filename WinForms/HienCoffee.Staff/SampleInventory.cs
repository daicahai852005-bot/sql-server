using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;

namespace HienCoffee.Staff
{
    internal sealed partial class SampleOperations
    {
        private const string Active = "Đang hoạt động";
        private const string Inactive = "Ngừng dùng";
        private const string Draft = "Nháp";
        private const string Posted = "Đã nhập kho";
        private const string Cancelled = "Đã hủy nháp";
        private const string In = "Nhập";
        private const string Out = "Xuất pha chế";
        private const string Adjustment = "Điều chỉnh";

        internal static readonly DateTime Day = new DateTime(2026, 12, 3);
        private readonly MenuPreviewCatalog catalog;
        private readonly List<Supplier> suppliers = new List<Supplier>();
        private readonly List<Ingredient> ingredients = new List<Ingredient>();
        private readonly List<Movement> movements = new List<Movement>();
        private readonly List<Purchase> purchases = new List<Purchase>();
        private readonly Dictionary<string, Recipe> recipes = new Dictionary<string, Recipe>();
        private readonly Dictionary<PreviewOrder, List<StockLine>> holds = new Dictionary<PreviewOrder, List<StockLine>>();
        private int sequence;
        private DateTime Moment => Day.AddHours(11).AddMinutes(sequence++);

        public SampleOperations(MenuPreviewCatalog catalog)
        {
            this.catalog = catalog;
            SeedInventory();
            SeedAccounting();
        }

        public SamplePage Page(string key)
        {
            switch (key)
            {
                case "recipes": return RecipesPage();
                case "ingredients": return IngredientsPage();
                case "suppliers": return SuppliersPage();
                case "purchases": return PurchasesPage();
                case "stockMovements": return MovementsPage();
                case "inventoryReport": return InventoryReportPage();
                default: return AccountingPage(key);
            }
        }

        private void SeedInventory()
        {
            var supplier = new Supplier { Code = "DEMO-NCC", Name = "Nhà cung cấp mẫu", Active = true };
            suppliers.Add(supplier);
            ingredients.AddRange(new[]
            {
                NewIngredient("CF", "Cà phê", "g", 100), NewIngredient("MILK", "Sữa đặc", "ml", 100),
                NewIngredient("ICE", "Đá", "g", 300), NewIngredient("CUP", "Ly", "cái", 10),
                NewIngredient("STRAW", "Ống hút", "cái", 10)
            });
            var opening = new Purchase { Code = "DEMO-OPENING", Supplier = supplier, Status = Draft };
            opening.Lines.AddRange(new[]
            {
                new StockLine(ingredients[0], 1000, 200), new StockLine(ingredients[1], 1000, 100),
                new StockLine(ingredients[2], 3000, 3.33333333m), new StockLine(ingredients[3], 100, 2000),
                new StockLine(ingredients[4], 100, 500)
            });
            purchases.Add(opening);
            Post(opening, Day.AddDays(-2).AddHours(9));
            purchases.Add(new Purchase { Code = "PN-MAU01", Supplier = supplier, Status = Draft,
                Lines = new List<StockLine> { new StockLine(ingredients[0], 500, 210) } });
            Recipe recipe = GetRecipe(MenuRecipeKey(catalog.Products[0], null));
            recipe.Version = 1;
            recipe.Lines.AddRange(CoffeePortion(1));
        }

        public string StockAlert()
        {
            var low = ingredients.Where(item => item.Active && item.Available <= item.Threshold).ToArray();
            if (low.Length == 0) return "Tồn kho: không có nguyên liệu dưới ngưỡng";
            string names = string.Join(", ", low.Take(2).Select(item => item.Name));
            return "Tồn thấp: " + names + (low.Length > 2 ? " và " + (low.Length - 2) + " nguyên liệu khác" : "");
        }

        private static Ingredient NewIngredient(string code, string name, string unit, decimal threshold)
        {
            return new Ingredient { Code = code, Name = name, Unit = unit, Threshold = threshold, Active = true };
        }

        private List<StockLine> CoffeePortion(int cups)
        {
            decimal[] amounts = { 25, 30, 150, 1, 1 };
            return ingredients.Take(amounts.Length).Select((item, index) => new StockLine(item, amounts[index] * cups, item.Cost)).ToList();
        }

        private SamplePage SuppliersPage()
        {
            return new SamplePage("Danh bạ dùng khi lập phiếu nhập.", new[] { "Mã", "Nhà cung cấp", "Liên hệ", "Địa chỉ", "Trạng thái" },
                () => suppliers.OrderBy(item => item.Code).Select(item => new SampleRow(item, ActiveLabel(item.Active),
                    item.Code, item.Name, item.Phone ?? "—", item.Address ?? "—", ActiveLabel(item.Active))))
            {
                Create = SampleDialogs.Edit("+ Thêm nhà cung cấp", SupplierForm(null), true),
                Actions = row => new[] { SampleDialogs.Edit("Sửa nhà cung cấp", SupplierForm((Supplier)row.Record)) }
            };
        }

        private SampleForm SupplierForm(Supplier item)
        {
            return new SampleForm(item == null ? "Thêm nhà cung cấp" : "Sửa nhà cung cấp", "Thông tin dùng khi lập phiếu nhập.")
            {
                Fields = new[]
                {
                    LockedCode(item?.Code), new SampleField("Tên", item?.Name), new SampleField("Số điện thoại", item?.Phone, 40),
                    new SampleField("Địa chỉ", item?.Address, 250), StatusField(item?.Active ?? true)
                },
                Save = data =>
                {
                    var f = data.Fields;
                    string code = f[0].ToUpperInvariant();
                    string issue = ValidateReference(code, f[1], suppliers.Any(other => other != item && other.Code == code));
                    if (issue != null) return issue;

                    Supplier saved = item ?? new Supplier { Code = code };
                    saved.Name = f[1];
                    saved.Phone = f[2];
                    saved.Address = f[3];
                    saved.Active = f[4] == Active;
                    if (item == null) suppliers.Add(saved);
                    return null;
                }
            };
        }

        private SamplePage IngredientsPage()
        {
            return new SamplePage("Tồn khả dụng bằng tồn thực tế trừ lượng đang giữ cho đơn.",
                new[] { "Nguyên liệu", "Tồn thực tế", "Đang giữ", "Khả dụng", "Ngưỡng", "Giá bình quân", "Trạng thái" },
                () => ingredients.Select(item => new SampleRow(item, item.Status,
                    item.Label, Quantity(item.OnHand, item.Unit), Quantity(item.Reserved, item.Unit),
                    Quantity(item.Available, item.Unit), Quantity(item.Threshold, item.Unit),
                    Number(item.Cost) + " ₫/" + item.Unit, item.Status)))
            {
                Create = SampleDialogs.Edit("+ Thêm nguyên liệu", IngredientForm(null), true),
                Actions = row =>
                {
                    var item = (Ingredient)row.Record;
                    return new[]
                    {
                        SampleDialogs.Edit("Sửa", IngredientForm(item)), SampleDialogs.Edit("Kiểm kê", CountForm(item), true),
                        SampleDialogs.View("Lịch sử nguyên liệu", MovementForm(movements.Where(entry => entry.Item == item), item.Label))
                    };
                },
                Summary = rows => new[] { rows.Count(row => ((Ingredient)row.Record).Active) + " đang dùng",
                    rows.Count(row => row.Status == "Tồn thấp") + " chạm ngưỡng cảnh báo" }
            };
        }

        private SampleForm IngredientForm(Ingredient item)
        {
            return new SampleForm(item == null ? "Thêm nguyên liệu" : "Sửa nguyên liệu", "Số tồn được cập nhật qua phiếu nhập và kiểm kê.")
            {
                Fields = new[] { LockedCode(item?.Code), new SampleField("Tên", item?.Name),
                    Choice("Đơn vị cơ sở", item?.Unit ?? "g", new[] { "g", "ml", "cái" }, item != null),
                    new SampleField("Ngưỡng cảnh báo", Number(item?.Threshold ?? 0), 24), StatusField(item?.Active ?? true) },
                Save = data =>
                {
                    var f = data.Fields;
                    string code = f[0].ToUpperInvariant();
                    string issue = ValidateReference(code, f[1], ingredients.Any(other => other != item && other.Code == code));
                    if (issue != null) return issue;
                    if (!TryQuantity(f[3], out decimal threshold) || threshold < 0) return "Ngưỡng cảnh báo phải là số không âm.";
                    if (item != null && f[4] == Inactive && (item.Reserved > 0 || recipes.Values.Any(recipe => recipe.Lines.Any(line => line.Item == item))))
                        return "Nguyên liệu còn được giữ hoặc đang dùng trong công thức mẫu.";

                    Ingredient saved = item ?? NewIngredient(code, f[1], f[2], threshold);
                    saved.Name = f[1];
                    saved.Threshold = threshold;
                    saved.Active = f[4] == Active;
                    if (item == null) ingredients.Add(saved);
                    return null;
                }
            };
        }

        private SampleForm CountForm(Ingredient item, Movement correction = null)
        {
            return new SampleForm("Kiểm kê · " + item.Name, "Tồn thực tế " + Quantity(item.OnHand, item.Unit) +
                " · Đang giữ " + Quantity(item.Reserved, item.Unit))
            {
                Fields = new[] { new SampleField("Lượng kiểm đếm (" + item.Unit + ")", Number(item.OnHand), 24), new SampleField("Lý do", "", 250) },
                SaveLabel = "Ghi điều chỉnh",
                Save = data =>
                {
                    if (!TryQuantity(data.Fields[0], out decimal total) || total < item.Reserved)
                        return "Lượng kiểm đếm phải hợp lệ và không thấp hơn lượng đang giữ.";
                    if (total == item.OnHand) return "Lượng kiểm đếm trùng tồn thực tế.";
                    if (data.Fields[1].Length == 0) return "Vui lòng nhập lý do kiểm kê.";

                    decimal difference = total - item.OnHand;
                    var movement = new Movement(item, Adjustment, difference, item.Cost,
                        correction == null ? "KK-" + (movements.Count + 1).ToString("00") : correction.Code,
                        Moment, data.Fields[1], correction?.Id);
                    movements.Add(movement);
                    item.OnHand = total;
                    return null;
                }
            };
        }

        private SamplePage RecipesPage()
        {
            return new SamplePage("Định lượng cho một ly hoặc một phần topping, theo đơn vị cơ sở.",
                new[] { "Món hoặc topping", "Kích cỡ", "Phiên bản", "Định lượng đang dùng" }, ReadRecipes)
            {
                FilterLabel = "Định lượng",
                Actions = row => new[] { SampleDialogs.Edit("Sửa định lượng", RecipeForm((RecipeChoice)row.Record), true) }
            };
        }

        private IEnumerable<SampleRow> ReadRecipes()
        {
            foreach (MenuProduct product in catalog.Products)
            {
                yield return RecipeRow(new RecipeChoice(product.Name, "Cỡ mặc định", GetRecipe(MenuRecipeKey(product, null))));
                foreach (MenuOption size in product.Sizes)
                {
                    yield return RecipeRow(new RecipeChoice(product.Name, size.Name, GetRecipe(MenuRecipeKey(product, size))));
                }
            }

            foreach (MenuOption topping in catalog.Toppings)
            {
                yield return RecipeRow(new RecipeChoice(topping.Name, "Topping", GetRecipe("T:" + topping.Id), true));
            }
        }

        private static string MenuRecipeKey(MenuProduct product, MenuOption option) =>
            "M:" + product.Id + ":" + (option?.Id ?? Guid.Empty);

        private Recipe GetRecipe(string key)
        {
            if (!recipes.TryGetValue(key, out Recipe recipe))
            {
                recipes[key] = recipe = new Recipe();
            }
            return recipe;
        }

        private static SampleRow RecipeRow(RecipeChoice choice)
        {
            Recipe recipe = choice.Recipe;
            string state = recipe.Version == 0 ? "Chưa có định lượng" : "Đã có định lượng";
            return new SampleRow(choice, state, choice.Name, choice.Variant,
                recipe.Version == 0 ? "—" : "v" + recipe.Version,
                recipe.Lines.Count == 0 ? state : string.Join(" · ", recipe.Lines.Select(line => line.Item.Name + " " + Quantity(line.Quantity, line.Item.Unit))));
        }

        private SampleForm RecipeForm(RecipeChoice item)
        {
            return new SampleForm("Định lượng · " + item.Name, item.Variant + " · Thêm hoặc sửa dòng định lượng theo đơn vị cơ sở.")
            {
                Columns = new[] { "Nguyên liệu", "Định lượng" },
                LineChoices = new[] { IngredientChoices(), null },
                Rows = item.Recipe.Lines.Select(line => new[] { line.Item.Label, Number(line.Quantity) }).ToArray(),
                SaveLabel = "Lưu định lượng",
                Save = data =>
                {
                    if (!ReadLines(data.Lines, false, out List<StockLine> lines, out string problem)) return problem;
                    item.Recipe.Lines = lines;
                    item.Recipe.Version = item.IsTopping ? 1 : item.Recipe.Version + 1;
                    return null;
                }
            };
        }

        private SamplePage PurchasesPage()
        {
            return new SamplePage("Lập phiếu nháp, xem các dòng và ghi sổ nhập kho.",
                new[] { "Mã phiếu", "Nhà cung cấp", "Tổng tiền", "Trạng thái", "Ghi sổ" },
                () => purchases.AsEnumerable().Reverse().Select(receipt => new SampleRow(receipt, receipt.Status,
                    receipt.Code, receipt.Supplier.Name, Money(receipt.Total), receipt.Status,
                    receipt.PostedAt.HasValue ? When(receipt.PostedAt.Value) : "—")))
            {
                Create = SampleDialogs.Edit("+ Lập phiếu nháp", PurchaseForm(null), true),
                Actions = row => PurchaseActions((Purchase)row.Record)
            };
        }

        private IEnumerable<SampleAction> PurchaseActions(Purchase receipt)
        {
            yield return SampleDialogs.View("Chi tiết phiếu", PurchaseDetail(receipt));
            if (receipt.Status == Draft)
            {
                yield return SampleDialogs.Edit("Sửa phiếu nháp", PurchaseForm(receipt));
                yield return SampleDialogs.Confirm("Ghi sổ nhập kho", "Ghi sổ " + receipt.Code + " · " + Money(receipt.Total) +
                    ". Kho tăng theo các dòng của phiếu.", () => Post(receipt, Moment));
                yield return SampleDialogs.Confirm("Hủy phiếu nháp", "Xác nhận hủy " + receipt.Code + ".", () =>
                {
                    if (receipt.Status != Draft) return "Chỉ có thể hủy phiếu nháp.";
                    receipt.Status = Cancelled;
                    return null;
                });
            }
        }

        private SampleForm PurchaseForm(Purchase receipt)
        {
            string[] supplierChoices = suppliers.Where(item => item.Active || item == receipt?.Supplier)
                .Select(item => item.Label).ToArray();
            return new SampleForm(receipt == null ? "Lập phiếu nháp" : "Sửa " + receipt.Code,
                "Nhập số lượng và đơn giá theo đơn vị của dòng. Có thể dùng kg hoặc lít để quy đổi về đơn vị cơ sở.")
            {
                Fields = new[] { Choice("Nhà cung cấp", receipt?.Supplier.Label ?? "", supplierChoices) },
                Columns = new[] { "Nguyên liệu", "Đơn vị nhập", "Số lượng", "Đơn giá (₫)" },
                LineChoices = new[] { IngredientChoices().Concat(receipt == null ? Enumerable.Empty<string>() : receipt.Lines.Select(line => line.Item.Label)).Distinct().ToArray(),
                    new[] { "g", "kg", "ml", "lít", "cái" }, null, null },
                Rows = receipt == null ? new string[0][] : receipt.Lines.Select(line => new[]
                    { line.Item.Label, line.Item.Unit, Number(line.Quantity), Number(line.Cost) }).ToArray(),
                SaveLabel = "Lưu phiếu nháp",
                Save = data =>
                {
                    Supplier supplier = suppliers.FirstOrDefault(item => item.Active && item.Label == data.Fields[0]);
                    if (supplier == null) return "Chọn nhà cung cấp đang hoạt động.";
                    if (!ReadLines(data.Lines, true, out List<StockLine> lines, out string problem)) return problem;
                    if (receipt != null && receipt.Status != Draft) return "Chỉ có thể sửa phiếu nháp.";

                    Purchase saved = receipt ?? new Purchase { Code = "PN-MAU" + purchases.Count.ToString("00"), Status = Draft };
                    saved.Supplier = supplier;
                    saved.Lines = lines;
                    if (receipt == null) purchases.Add(saved);
                    return null;
                }
            };
        }

        private static SampleForm PurchaseDetail(Purchase receipt)
        {
            string note = receipt.Supplier.Name + " · " + receipt.Status + " · Tổng phiếu " + Money(receipt.Total);
            if (receipt.PostedAt.HasValue) note += Environment.NewLine + "Ghi sổ " + When(receipt.PostedAt.Value) + " · Nhân viên kho mẫu";
            return new SampleForm(receipt.Code, note)
            {
                Columns = new[] { "Nguyên liệu", "Lượng theo đơn vị cơ sở", "Đơn giá cơ sở", "Thành tiền" },
                Rows = receipt.Lines.Select(line => new[] { line.SnapshotName, Quantity(line.Quantity, line.Item.Unit),
                    Number(line.Cost) + " ₫", Money(line.Total) }).ToArray()
            };
        }

        private string Post(Purchase receipt, DateTime at)
        {
            if (receipt.Status != Draft || !receipt.Supplier.Active || receipt.Lines.Count == 0 || receipt.Lines.Any(line => !line.Item.Active))
                return "Phiếu nháp, nhà cung cấp hoặc nguyên liệu chưa đủ điều kiện ghi sổ.";

            foreach (StockLine line in receipt.Lines)
            {
                var item = line.Item;
                decimal updated = item.OnHand + line.Quantity;
                item.Cost = (item.OnHand * item.Cost + line.Total) / updated;
                item.OnHand = updated;
                movements.Add(new Movement(item, In, line.Quantity, line.Cost, receipt.Code, at));
            }
            receipt.PostedAt = at;
            receipt.Status = Posted;
            return null;
        }

        private SamplePage MovementsPage()
        {
            return new SamplePage("Tra cứu nhập, xuất pha chế và điều chỉnh mẫu.", MovementColumns,
                () => movements.OrderByDescending(item => item.At).Select(item => new SampleRow(item, item.Type, MovementCells(item))))
            {
                FilterLabel = "Loại biến động",
                Actions = row =>
                {
                    var item = (Movement)row.Record;
                    var actions = new List<SampleAction>
                    {
                        SampleDialogs.View("Chi tiết biến động", MovementForm(new[] { item }, item.IngredientLabel))
                    };
                    var receipt = purchases.FirstOrDefault(purchase => purchase.Code == item.Code);
                    if (receipt != null) actions.Add(SampleDialogs.View("Mở phiếu nhập", PurchaseDetail(receipt)));
                    if (item.Type == Adjustment) actions.Add(SampleDialogs.Edit("Điều chỉnh liên kết", CountForm(item.Item, item)));
                    return actions;
                }
            };
        }

        private SamplePage InventoryReportPage()
        {
            return new SamplePage("Đối chiếu sổ kho, tồn thực tế và lượng đang giữ.",
                new[] { "Nguyên liệu", "Nhập", "Xuất", "Điều chỉnh", "Theo sổ", "Tồn thực tế", "Đang giữ", "Theo đơn",
                    "Khả dụng", "Giá trị tồn", "Đối chiếu" }, () => ingredients.Select(item =>
                {
                    decimal incoming = MovementQuantity(item, In);
                    decimal outgoing = -MovementQuantity(item, Out);
                    decimal adjusted = MovementQuantity(item, Adjustment);
                    decimal ledger = incoming - outgoing + adjusted;
                    decimal held = holds.Values.SelectMany(lines => lines).Where(line => line.Item == item).Sum(line => line.Quantity);
                    string state = ledger == item.OnHand && held == item.Reserved ? "Khớp" : "Chênh lệch";
                    return new SampleRow(item, state, item.Label, Number(incoming), Number(outgoing), Number(adjusted),
                        Number(ledger), Number(item.OnHand), Number(item.Reserved), Number(held), Number(item.Available),
                        Money(RoundMoney(item.OnHand * item.Cost)), state);
                }))
            {
                FilterLabel = "Đối chiếu",
                Summary = rows => new[] { rows.Count(row => row.Status != "Khớp") + " nguyên liệu có chênh lệch",
                    "Giá trị tồn " + Money(rows.Sum(row => { var item = (Ingredient)row.Record; return RoundMoney(item.OnHand * item.Cost); })) },
                Actions = row => new[] { SampleDialogs.View("Xem sổ kho", MovementForm(
                    movements.Where(item => item.Item == row.Record), ((Ingredient)row.Record).Label)) }
            };
        }

        private decimal MovementQuantity(Ingredient item, string type) =>
            movements.Where(movement => movement.Item == item && movement.Type == type).Sum(movement => movement.Quantity);

        private static readonly string[] MovementColumns = { "Thời điểm", "Nguyên liệu", "Loại", "Lượng", "Đơn giá chốt", "Giá trị", "Chứng từ", "Người ghi" };
        private static string[] MovementCells(Movement row) => new[] { When(row.At), row.IngredientLabel, row.Type,
            Quantity(row.Quantity, row.Item.Unit), Number(row.Cost) + " ₫", Money(row.Value),
            string.Join(" · ", new[] { row.Code, row.Reason, row.Correction }.Where(value => !string.IsNullOrEmpty(value))), "Nhân viên mẫu" };

        private static SampleForm MovementForm(IEnumerable<Movement> rows, string title)
        {
            return new SampleForm(title, "Dòng nhập, xuất và điều chỉnh trong sổ mẫu.")
            {
                Columns = MovementColumns, Rows = rows.OrderByDescending(row => row.At).Select(MovementCells).ToArray()
            };
        }

        private string[] IngredientChoices() => ingredients.Where(item => item.Active).Select(item => item.Label).ToArray();

        private bool ReadLines(string[][] source, bool purchase, out List<StockLine> lines, out string problem)
        {
            lines = new List<StockLine>();
            problem = "Vui lòng nhập ít nhất một dòng nguyên liệu.";
            if (source.Length == 0) return false;
            var used = new HashSet<Ingredient>();
            foreach (string[] entry in source)
            {
                Ingredient item = ingredients.FirstOrDefault(candidate => candidate.Active && candidate.Label == entry[0]);
                if (item == null || !used.Add(item))
                {
                    problem = "Chọn nguyên liệu đang dùng và chỉ nhập một dòng cho mỗi nguyên liệu.";
                    return false;
                }
                if (!TryQuantity(entry[purchase ? 2 : 1], out decimal quantity) || quantity <= 0)
                {
                    problem = "Số lượng phải là số dương.";
                    return false;
                }

                decimal cost = 0;
                if (purchase)
                {
                    decimal scale = entry[1] == item.Unit ? 1 : entry[1] == "kg" && item.Unit == "g" ||
                        entry[1] == "lít" && item.Unit == "ml" ? 1000 : 0;
                    if (scale == 0 || !TryQuantity(entry[3], out cost) || cost < 0)
                    {
                        problem = "Đơn vị nhập hoặc đơn giá không hợp lệ.";
                        return false;
                    }
                    quantity *= scale;
                    cost /= scale;
                }

                var line = new StockLine(item, quantity, cost);
                _ = line.Total;
                lines.Add(line);
            }
            _ = lines.Sum(line => line.Total);
            return true;
        }

        private static string ValidateReference(string code, string name, bool duplicate)
        {
            if (!Regex.IsMatch(code, @"\A[A-Z0-9][A-Z0-9_-]{0,31}\z") || name.Length == 0) return "Vui lòng nhập mã hợp lệ và tên.";
            return duplicate ? "Mã đã tồn tại." : null;
        }

        private static SampleField LockedCode(string code) => new SampleField("Mã", code, 32) { Locked = code != null };
        private static string ActiveLabel(bool active) => active ? Active : Inactive;
        private static SampleField StatusField(bool active) => Choice("Trạng thái", ActiveLabel(active), new[] { Active, Inactive });
        private static SampleField Choice(string label, string value, string[] choices, bool locked = false) =>
            new SampleField(label, value) { Choices = choices, Locked = locked };
        private static string Number(decimal value) => value.ToString("0.########", MenuPreviewCatalog.Vietnamese);
        private static string Quantity(decimal value, string unit) => Number(value) + " " + unit;
        private static string Money(long value) => value.ToString("N0", MenuPreviewCatalog.Vietnamese) + " ₫";
        private static long RoundMoney(decimal value) => (long)decimal.Round(value, 0, MidpointRounding.AwayFromZero);
        private static string When(DateTime value) => value.ToString("HH:mm dd/MM/yyyy", MenuPreviewCatalog.Vietnamese);
        private static bool TryQuantity(string value, out decimal result) => decimal.TryParse(value.Replace(',', '.'),
            NumberStyles.AllowDecimalPoint | NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out result) &&
            Math.Abs(result) <= 1000000000m;

        private sealed class Supplier
        {
            public string Code, Name, Phone, Address;
            public bool Active;
            public string Label => Code + " · " + Name;
        }
        private sealed class Ingredient
        {
            public string Code, Name, Unit;
            public bool Active;
            public decimal OnHand, Reserved, Cost, Threshold;
            public decimal Available => OnHand - Reserved;
            public string Status => !Active ? Inactive : Available <= Threshold ? "Tồn thấp" : ActiveLabel(Active);
            public string Label => Name + " · " + Code;
        }
        private sealed class Purchase
        {
            public string Code, Status;
            public Supplier Supplier;
            public DateTime? PostedAt;
            public List<StockLine> Lines = new List<StockLine>();
            public long Total => Lines.Sum(item => item.Total);
        }
        private sealed class StockLine
        {
            public StockLine(Ingredient item, decimal quantity, decimal cost)
            {
                Item = item; SnapshotName = item.Name; Quantity = quantity; Cost = cost;
            }
            public Ingredient Item { get; }
            public string SnapshotName { get; }
            public decimal Quantity { get; }
            public decimal Cost { get; }
            public long Total => RoundMoney(Quantity * Cost);
        }
        private sealed class Recipe
        {
            public int Version;
            public List<StockLine> Lines = new List<StockLine>();
        }
        private sealed class RecipeChoice
        {
            public RecipeChoice(string name, string variant, Recipe recipe, bool isTopping = false)
            {
                Name = name; Variant = variant; Recipe = recipe; IsTopping = isTopping;
            }
            public string Name { get; }
            public string Variant { get; }
            public Recipe Recipe { get; }
            public bool IsTopping { get; }
        }
        private sealed class Movement
        {
            public Movement(Ingredient item, string type, decimal quantity, decimal cost, string code, DateTime at,
                string reason = null, string correction = null)
            {
                Item = item; Type = type; Quantity = quantity; Cost = cost; Code = code; At = at; Reason = reason; Correction = correction;
            }
            public string Id { get; } = "KHO-" + Guid.NewGuid().ToString("N").Substring(0, 8);
            public Ingredient Item { get; }
            public string IngredientLabel => Item.Label;
            public string Type { get; }
            public decimal Quantity { get; }
            public decimal Cost { get; }
            public long Value => RoundMoney(Math.Abs(Quantity) * Cost);
            public string Code { get; }
            public DateTime At { get; }
            public string Reason { get; }
            public string Correction { get; }
        }
    }
}
