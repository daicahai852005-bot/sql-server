
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed partial class SqlStaffForm
    {
        private async Task WriteRecord(string key, Dictionary<string, object> input, bool refresh = true)
        {
            input["requestKey"] = Guid.NewGuid().ToString();
            await api.Post<object>("manage/" + key, input);
            if (refresh) await LoadSelectedPage();
        }

        private async Task EditTableRecord(SqlTable table)
        {
            var source = await api.Get<SqlTable[]>("tables");
            if (IsDisposed) return;
            using (var editor = new TableEditorForm(table?.Code, table?.Active ?? true,
                table != null && (table.PendingOrders > 0 || table.ActiveOrders > 0),
                source.Where(item => item.Id != table?.Id).Select(item => item.Code)))
            {
                if (editor.ShowDialog(this) != DialogResult.OK) return;
                await WriteRecord("tables", new Dictionary<string, object>
                {
                    ["code"] = editor.TableCode, ["previous"] = table?.Code ?? "", ["active"] = editor.IsTableActive
                });
            }
        }

        private async Task EditCategoryRecord(StaffRecord row)
        {
            var source = await api.Get<SqlDisplayPage>("records/categories");
            if (IsDisposed) return;
            string old = row?.Source[0];
            using (var editor = new CategoryEditorForm(old, old == null || row.Source[1] == "Hoạt động",
                source.Values.Select(item => item[0]).Where(name => name != old)))
            {
                if (editor.ShowDialog(this) != DialogResult.OK) return;
                await WriteRecord("categories", new Dictionary<string, object>
                {
                    ["name"] = editor.CategoryName, ["previous"] = old ?? "", ["active"] = editor.IsCategoryActive
                });
            }
        }

        private async Task EditToppingRecord(StaffRecord row)
        {
            var source = await api.Get<SqlDisplayPage>("records/options");
            if (IsDisposed) return;
            var names = source.Values.Where(item => item[0] == "Topping").Select(item => item[2]).Distinct().ToArray();
            var details = row?.Source;
            var input = ReadOption(this, details, names, "topping", "Giá");
            if (input == null) return;
            input["kind"] = "topping";
            input["product"] = "";
            await WriteRecord("options", input);
        }

        private static Dictionary<string, object> ReadOption(IWin32Window owner, string[] row, IEnumerable<string> names, string label, string priceLabel)
        {
            var option = row == null ? null : new MenuOption(row[2], (long)DecimalValue(row[3])) { Active = row[4] == "Hoạt động" };
            using (var editor = new MenuOptionEditorForm(option, names.Where(name => name != option?.Name), label, priceLabel))
            {
                if (editor.ShowDialog(owner) != DialogResult.OK) return null;
                return new Dictionary<string, object>
                {
                    ["previous"] = option?.Name ?? "", ["name"] = editor.OptionName,
                    ["price"] = editor.OptionPrice.ToString(CultureInfo.InvariantCulture), ["active"] = editor.IsOptionActive
                };
            }
        }

        private async Task ManageSizes(string drink, string id)
        {
            var source = await api.Get<SqlDisplayPage>("records/options");
            if (IsDisposed) return;

            using (var dialog = new Form
            {
                Text = "Kích cỡ · " + drink, StartPosition = FormStartPosition.CenterParent, ShowInTaskbar = false,
                ClientSize = new Size(600, 385), MinimumSize = new Size(495, 330), BackColor = StaffStyle.Paper,
                Font = Font, Padding = new Padding(14)
            })
            {
                var layout = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 4, Margin = new Padding(0) };
                layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 38F));
                layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 28F));
                layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
                layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 46F));
                var message = StaffStyle.Caption("Quản lý phụ thu và trạng thái từng kích cỡ.", 9.5F, false, StaffStyle.Muted);
                var add = StaffStyle.ActionButton("Thêm kích cỡ", true);
                var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(0, 8, 0, 0) };
                actions.Controls.Add(add);
                bool busy = false;

                string[][] Sizes() => source.Values.Where(row => row[0] == "Kích cỡ" && string.Equals(row[5], id, StringComparison.OrdinalIgnoreCase)).ToArray();

                StaffRecordView view = null;
                view = new StaffRecordView(0, "Chưa có kích cỡ", new StaffTableAction("Sửa", async row => await Edit(row.Source)));
                void Bind() => view.Bind(new[] { "Tên kích cỡ", "Phụ thu", "Trạng thái" },
                    Sizes().Select(row => new StaffRecord(new[] { row[2], SqlDisplay.Amount(row[3]), row[4] }, row)));

                async Task Edit(string[] row)
                {
                    if (busy) return;
                    var input = ReadOption(dialog, row, Sizes().Select(item => item[2]), "kích cỡ", "Phụ thu");
                    if (input == null) return;
                    busy = true;
                    add.Enabled = view.Enabled = false;
                    try
                    {
                        input["kind"] = "size";
                        input["product"] = drink;
                        input["productId"] = id;
                        await WriteRecord("options", input, false);
                        source = await api.Get<SqlDisplayPage>("records/options");
                        Bind();
                        message.Text = "Đã lưu kích cỡ.";
                    }
                    catch (InvalidOperationException error) { message.Text = error.Message; }
                    catch (System.Net.Http.HttpRequestException) { message.Text = "Chưa kết nối được API."; }
                    catch (TaskCanceledException) { message.Text = "API chưa phản hồi."; }
                    finally { busy = false; add.Enabled = view.Enabled = true; }
                }
                add.Click += async (sender, args) => await Edit(null);
                dialog.FormClosing += (sender, args) => { if (busy) args.Cancel = true; };
                layout.Controls.Add(StaffStyle.Caption(dialog.Text, 17F, true), 0, 0);
                layout.Controls.Add(message, 0, 1);
                layout.Controls.Add(view, 0, 2);
                layout.Controls.Add(actions, 0, 3);
                dialog.Controls.Add(layout);
                Bind();
                dialog.ShowDialog(this);
            }
        }

        private async Task EditDrink(StaffRecord record)
        {
            string[] original = record?.Source;
            var categoriesTask = api.Get<SqlDisplayPage>("records/categories");
            var toppingsTask = api.Get<SqlDisplayPage>("records/options");
            var drinkTask = original != null ? api.Get<SqlDrinkSettings>("workspace/product/" + original[5]) :
                Task.FromResult<SqlDrinkSettings>(null);
            await Task.WhenAll(categoriesTask, toppingsTask, drinkTask);
            if (IsDisposed) return;

            var catalog = new MenuPreviewCatalog();
            catalog.Products.Clear();
            catalog.Categories.Clear();
            catalog.Toppings.Clear();
            foreach (var row in categoriesTask.Result.Values)
                catalog.Categories.Add(new MenuCategory(row[0]) { Active = row[1] == "Hoạt động" });
            foreach (var entry in toppingsTask.Result.Values.Where(row => row[0] == "Topping").GroupBy(row => row[2]))
            {
                var row = entry.First();
                catalog.Toppings.Add(new MenuOption(row[2], (long)DecimalValue(row[3])) { Active = row[4] == "Hoạt động" });
            }
            var details = drinkTask.Result;
            MenuProduct product = null;
            if (original != null)
            {
                var photo = MenuPhoto.Options.FirstOrDefault(candidate => candidate.LocalPath != null && candidate.LocalPath == details.Image)
                    ?? (details.Uploaded || !string.IsNullOrWhiteSpace(details.Image) ? MenuPhoto.StoredUpload : MenuPhoto.None);
                product = new MenuProduct(original[1], catalog.Categories.First(category => category.Name == original[0]),
                    (long)DecimalValue(original[2]), details.Description, photo, original[3] != "Ngừng", original[3] == "Đang phục vụ",
                    Guid.Parse(original[5]));
                product.Toppings.AddRange(catalog.Toppings.Where(item => details.Toppings.Contains(item.Name)));
                catalog.Products.Add(product);
            }

            using (var editor = new ProductEditorForm(catalog, product, allowUpload: true))
            {
                if (editor.ShowDialog(this) != DialogResult.OK) return;
                var saved = editor.SavedProduct;
                var photo = saved.Photo;
                string mode = photo == MenuPhoto.StoredUpload ? "keep" : photo.UploadedBytes != null ? "upload" : photo.LocalPath != null ? "local" : "none";
                await WriteRecord("menu", new Dictionary<string, object>
                {
                    ["productId"] = product?.Id.ToString(), ["previous"] = product?.Name ?? "",
                    ["previousCategory"] = product?.Category.Name ?? "", ["category"] = saved.Category.Name,
                    ["name"] = saved.Name, ["description"] = saved.Description, ["active"] = saved.Active,
                    ["available"] = saved.Available, ["price"] = saved.Price.ToString(CultureInfo.InvariantCulture),
                    ["toppings"] = saved.Toppings.Select(item => item.Name).ToArray(), ["imageMode"] = mode,
                    ["image"] = photo.UploadedBytes != null ? Convert.ToBase64String(photo.UploadedBytes) : photo.LocalPath
                });
            }
        }

        private async Task EditRecipe(string[] row)
        {
            var modelTask = api.Get<SqlRecipeSettings>("workspace/recipe/" + row[3] + "?kind=" + row[5] +
                (row[4] == "—" ? "" : "&variant=" + row[4]));
            var inventoryTask = api.Get<SqlDisplayPage>("records/inventory");
            await Task.WhenAll(modelTask, inventoryTask);
            if (IsDisposed) return;
            var model = modelTask.Result;
            var choices = inventoryTask.Result.Values.Where(item => item[8] == "Hoạt động")
                .Select(item => item[0]).Concat(model.Items.Select(item => item.Code)).Distinct().ToArray();
            var data = new SampleForm("Định lượng · " + row[0], row[1] + " · Theo đơn vị cơ sở của nguyên liệu.")
            {
                Columns = new[] { "Mã nguyên liệu", "Định lượng" },
                Rows = model.Items.Select(item => new[] { item.Code, item.Quantity }).ToArray(),
                LineChoices = new string[][] { choices, null },
                SaveLabel = "Lưu định lượng"
            };
            string[][] input = ReadDocumentLines(data);
            if (input == null) return;
            await WriteRecord("recipes", new Dictionary<string, object>
            {
                ["targetId"] = row[3], ["sizeId"] = row[4] == "—" ? "" : row[4], ["recipeKind"] = row[5], ["version"] = model.Version,
                ["lines"] = input.Select(line => new { ingredient = line[0], quantity = line[1] }).ToArray()
            });
        }

        private string[][] ReadDocumentLines(SampleForm form)
        {
            string[][] result = null;
            form.Save = input =>
            {
                if (input.Lines.Length == 0 || input.Lines.Any(line => line.Any(string.IsNullOrWhiteSpace)))
                    return "Nhập đầy đủ các dòng trước khi lưu.";
                result = input.Lines;
                return null;
            };
            SampleDialogs.Open(this, form);
            return result;
        }

        private async Task ManagePurchase(SqlPurchaseDetail draft)
        {
            var suppliersTask = api.Get<SqlDisplayPage>("records/suppliers");
            var inventoryTask = api.Get<SqlDisplayPage>("records/inventory");
            await Task.WhenAll(suppliersTask, inventoryTask);
            if (IsDisposed) return;
            var suppliers = suppliersTask.Result.Values.Where(row => row[4] == "Hoạt động").Select(row => row[0]).ToArray();
            if (suppliers.Length == 0) throw new InvalidOperationException("Cần có nhà cung cấp hoạt động trước khi lập phiếu.");
            var materials = inventoryTask.Result.Values.Where(row => row[8] == "Hoạt động").Select(row => row[0]).ToArray();
            var code = new SampleField("Mã phiếu", draft?.Code ?? "", 32) { Locked = draft != null };
            var form = new SampleForm(draft == null ? "Lập phiếu nháp" : "Sửa phiếu nháp", "Kiểm tra nhà cung cấp và đơn vị cho từng dòng.")
            {
                Fields = new[] { code, new SampleField("Mã nhà cung cấp", draft?.SupplierCode ?? "") { Choices = suppliers } },
                Columns = new[] { "Mã nguyên liệu", "Đơn vị", "Số lượng", "Đơn giá (₫)" },
                LineChoices = new string[][] { materials, new[] { "g", "kg", "ml", "lít", "piece" }, null, null },
                Rows = draft?.Items.Select(line => new[] { line.Code, line.Unit, line.Quantity, line.Cost }).ToArray() ?? new string[0][],
                SaveLabel = "Lưu phiếu nháp"
            };
            SampleValues result = null;
            form.Save = input =>
            {
                if (string.IsNullOrWhiteSpace(input.Fields[0]) || input.Lines.Length == 0 ||
                    input.Lines.Any(line => line.Any(string.IsNullOrWhiteSpace)))
                    return "Nhập mã phiếu và đầy đủ các cột của từng dòng.";
                result = input;
                return null;
            };
            SampleDialogs.Open(this, form);
            if (result == null) return;
            var payload = new Dictionary<string, object>
            {
                ["code"] = result.Fields[0], ["supplier"] = result.Fields[1],
                ["lines"] = result.Lines.Select(line => new { ingredient = line[0], unit = line[1], quantity = line[2], cost = line[3] }).ToArray()
            };
            if (draft != null) payload["revision"] = draft.Revision;
            await WriteRecord("purchase-draft", payload, draft == null);
        }

        private async Task ShowPurchase(string code)
        {
            while (!IsDisposed)
            {
                var draft = await api.Get<SqlPurchaseDetail>("workspace/purchase/" + Uri.EscapeDataString(code));
                if (IsDisposed) return;
                string heading = draft.Supplier + "  ·  " + PurchaseState(draft.Status) + "  ·  Tổng phiếu " + SqlDisplay.Amount(draft.Total);
                string trace = "Người lập · " + (draft.CreatedBy ?? "—");
                if (draft.Status == "POSTED")
                    trace += "     Ghi sổ · " + SqlDisplay.Date(draft.PostedAt) + " · " + (draft.PostedBy ?? "—");
                var actions = draft.Status == "DRAFT" && CanEditStock ? new[] { "Ghi sổ phiếu", "Sửa phiếu nháp", "Hủy phiếu nháp" } : new string[0];
                using (var form = new StaffDocumentView(draft.Code, heading, trace,
                    new[] { "Nguyên liệu", "Lượng theo đơn vị cơ sở", "Đơn giá cơ sở", "Thành tiền" },
                    draft.Items.Select(line => new[] { line.Name, Quantity(line.Quantity, line.Unit), StockCost(line.Cost, null), SqlDisplay.Amount(line.Total) }),
                    actions))
                {
                    if (form.ShowDialog(this) != DialogResult.OK) break;
                    if (form.Operation == "Sửa phiếu nháp") await ManagePurchase(draft);
                    else if (Confirm(form.Operation, "Phiếu nhập " + draft.Code + ".", form.Operation))
                        await WriteRecord(form.Operation == "Ghi sổ phiếu" ? "purchase-post" : "purchase-cancel",
                            new Dictionary<string, object> { ["code"] = draft.Code, ["revision"] = draft.Revision }, false);
                }
            }
            if (!IsDisposed) await LoadSelectedPage();
        }

        private async Task CountIngredient(string[] ingredient, string correctionId = null, string sourceCode = null)
        {
            if (ingredient[8] != "Hoạt động") throw new InvalidOperationException("Nguyên liệu đã ngừng dùng.");
            string[] result = null;
            string caption = "Tồn thực tế " + Quantity(ingredient[3], ingredient[2]) + " · Đang giữ " + Quantity(ingredient[4], ingredient[2]);
            if (sourceCode != null) caption += " · Sửa cho " + sourceCode;
            SampleDialogs.Open(this, new SampleForm("Kiểm kê " + ingredient[1], caption)
            {
                Fields = new[] { new SampleField("Lượng thực đếm (" + ShowUnit(ingredient[2]) + ")", ingredient[3], 23),
                    new SampleField("Lý do", "", 250) },
                SaveLabel = "Ghi điều chỉnh",
                Save = values =>
                {
                    if (values.Fields.Any(string.IsNullOrWhiteSpace)) return "Nhập lượng kiểm đếm và lý do.";
                    result = values.Fields;
                    return null;
                }
            });
            if (result == null) return;
            await WriteRecord("stock-count", new Dictionary<string, object>
            {
                ["code"] = ingredient[0], ["quantity"] = result[0], ["reason"] = result[1],
                ["expected"] = ingredient[3], ["correction"] = correctionId
            });
        }

        private async Task CorrectMovement(StaffRecord movement)
        {
            var materials = await api.Get<SqlDisplayPage>("records/inventory");
            if (IsDisposed) return;
            var ingredient = materials.Values.FirstOrDefault(row => row[0] == movement.Source[12]);
            if (ingredient == null) throw new InvalidOperationException("Không tìm thấy nguyên liệu.");
            await CountIngredient(ingredient, movement.Source[11], movement.Source[0]);
        }
    }

    internal sealed class StaffDocumentView : Form
    {
        public StaffDocumentView(string title, string description, string note, string[] headers, IEnumerable<string[]> rows, string[] actions)
        {
            Text = title;
            StartPosition = FormStartPosition.CenterParent;
            ClientSize = new Size(725, 495);
            MinimumSize = new Size(550, 410);
            ShowInTaskbar = false;
            MinimizeBox = false;
            BackColor = StaffStyle.Paper;
            Font = new Font("Segoe UI", 10F);
            var layout = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 5, Margin = new Padding(0), Padding = new Padding(16, 8, 16, 8)
            };
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 43F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 31F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 28F));
            layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 42F));
            layout.Controls.Add(StaffStyle.Caption(title, 19F, true), 0, 0);
            layout.Controls.Add(StaffStyle.Caption(description, 11F, true), 0, 1);
            layout.Controls.Add(StaffStyle.Caption(note, 9F, false, StaffStyle.Muted), 0, 2);
            var table = new StaffRecordView(0, "Chưa có dòng chi tiết");
            table.Bind(headers, rows.Select(row => new StaffRecord(row)));
            layout.Controls.Add(table, 0, 3);
            var footer = new FlowLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(0, 6, 0, 0) };
            foreach (string action in actions)
            {
                var button = StaffStyle.ActionButton(action, action == actions[0]);
                button.Click += (sender, args) => { Operation = action; DialogResult = DialogResult.OK; };
                footer.Controls.Add(button);
            }
            var close = StaffStyle.ActionButton("Đóng");
            close.DialogResult = DialogResult.Cancel;
            CancelButton = close;
            footer.Controls.Add(close);
            layout.Controls.Add(footer, 0, 4);
            Controls.Add(layout);
        }

        public string Operation { get; private set; }
    }

    internal sealed class SqlDrinkSettings
    {
        public string Description { get; set; }
        public string Image { get; set; }
        public bool Uploaded { get; set; }
        public string[] Toppings { get; set; }
    }

    internal sealed class SqlRecipeSettings
    {
        public string Version { get; set; }
        public SqlRecipeLine[] Items { get; set; }
    }

    internal sealed class SqlRecipeLine
    {
        public string Code { get; set; }
        public string Quantity { get; set; }
    }

    internal sealed class SqlPurchaseDetail
    {
        public string Code { get; set; }
        public string Status { get; set; }
        public string SupplierCode { get; set; }
        public string Supplier { get; set; }
        public string Total { get; set; }
        public string Revision { get; set; }
        public string PostedAt { get; set; }
        public string CreatedBy { get; set; }
        public string PostedBy { get; set; }
        public SqlPurchaseLine[] Items { get; set; }
    }

    internal sealed class SqlPurchaseLine
    {
        public string Code { get; set; }
        public string Name { get; set; }
        public string Unit { get; set; }
        public string Quantity { get; set; }
        public string Cost { get; set; }
        public string Total { get; set; }
    }
}
