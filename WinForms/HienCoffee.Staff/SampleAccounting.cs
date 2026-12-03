using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace HienCoffee.Staff
{
    internal sealed partial class SampleOperations
    {
        private const string Invoice = "Hóa đơn nội bộ";
        private const string Revenue = "Doanh thu ghi nhận";
        private const string Cost = "Giá vốn bán hàng";
        private const string Waste = "Hao tổn sau pha chế";
        private const string Rebate = "Giảm trừ doanh thu";
        private const string Collected = "Thu từ khách";
        private const string Refunded = "Hoàn tiền khách";
        private const string Expense = "Chi phí vận hành";
        private const string SupplierPayment = "Trả nhà cung cấp";
        private const string OperatingPayment = "Chi trả vận hành";
        private const string Pending = "Chờ tiếp nhận";
        private const string Accepted = "Đã tiếp nhận";
        private const string Preparing = "Đang pha chế";
        private const string Ready = "Chờ phục vụ";
        private const string Served = "Đã phục vụ";
        private const string Completed = "Hoàn thành";
        private const string CancelOrder = "Đã hủy";

        private readonly List<AccountingEntry> entries = new List<AccountingEntry>();
        public IReadOnlyList<PreviewOrder> Orders { get; } = PreviewOrder.CreateSamples();

        private void SeedAccounting()
        {
            foreach (PreviewOrder order in Orders)
            {
                if (order.Status == Pending || order.Status == Accepted)
                {
                    var stock = CoffeePortion(order.Lines.Sum(line => line.Quantity));
                    holds.Add(order, stock);
                    foreach (StockLine line in stock) line.Item.Reserved += line.Quantity;
                }
                else if (order.Status == Preparing || order.Status == Completed)
                {
                    Issue(order, CoffeePortion(order.Lines.Sum(line => line.Quantity)),
                        order.Timeline.First(item => item.Status == Preparing).Time, false);
                }

                if (order.Collected != 0)
                {
                    Add(Collected, "PT-" + order.Code, order.Collected, order.CreatedAt.AddMinutes(1),
                        order, null, order.PaymentMethod);
                }
                if (order.Refunded != 0)
                {
                    Add(Refunded, "PC-" + order.Code, order.Refunded, order.Timeline.Last().Time, order, null, "Khách đổi ý");
                }
                if (order.Status == Completed)
                {
                    BookSale(order, order.Timeline.Last().Time);
                }
            }

            Add(Expense, "CP-MAU01", 8000, Day.AddHours(8), null, null, "Vật tư vệ sinh");
            Add(OperatingPayment, "PC-MAU01", 3000, Day.AddHours(8).AddMinutes(15), null, "CP-MAU01", "Chi một phần");
        }

        private SamplePage AccountingPage(string key)
        {
            switch (key)
            {
                case "employees": return EmployeesPage();
                case "invoices": return AccountingList("Hóa đơn được lập khi đơn đã hoàn thành.", new[] { Invoice });
                case "cashReceipts": return AccountingList("Tra cứu phiếu thu và đơn liên kết.", new[] { Collected });
                case "cashPayments":
                    return AccountingList("Phiếu chi hoàn tiền, chi vận hành và trả nhà cung cấp.",
                        new[] { Refunded, OperatingPayment, SupplierPayment }, SampleDialogs.Edit("+ Ghi phiếu chi", DisbursementForm(), true));
                case "expenses":
                    var expenses = AccountingList("Ghi nhận chi phí theo ngày, độc lập với ngày chi tiền.",
                        new[] { Expense }, SampleDialogs.Edit("+ Ghi chi phí", ExpenseForm(), true));
                    expenses.FilterMode = false;
                    return expenses;
                case "revenue":
                    return Report("Đối chiếu doanh thu ghi nhận và giảm trừ theo ngày Việt Nam.",
                        new[] { Revenue, Rebate }, rows => new[]
                        {
                            "Doanh thu " + Money(Sum(rows, Revenue)), "Giảm trừ " + Money(Sum(rows, Rebate)),
                            "Doanh thu thuần " + Money(Sum(rows, Revenue) - Sum(rows, Rebate))
                        });
                case "costOfGoods":
                    return Report("Đối chiếu giá vốn và hao tổn với dòng xuất đã chốt.",
                        new[] { Cost, Waste }, rows => new[] { "Giá vốn " + Money(Sum(rows, Cost)), "Hao tổn " + Money(Sum(rows, Waste)) });
                case "profit":
                    return Report("Kết quả kinh doanh và dòng tiền từ chứng từ nguồn.",
                        new[] { Revenue, Rebate, Cost, Waste, Expense, Collected, Refunded, SupplierPayment, OperatingPayment }, ProfitSummary);
                default: return null;
            }
        }

        private static SamplePage EmployeesPage()
        {
            var rows = new[]
            {
                new SampleRow(null, "Hoạt động", "Quản trị viên mẫu", "Quản trị viên", "Hoạt động"),
                new SampleRow(null, "Hoạt động", "Quản lý mẫu", "Quản lý", "Hoạt động"),
                new SampleRow(null, "Hoạt động", "Nhân viên pha chế mẫu", "Nhân viên bán hàng / pha chế", "Hoạt động"),
                new SampleRow(null, "Hoạt động", "Thu ngân mẫu", "Thu ngân", "Hoạt động"),
                new SampleRow(null, "Hoạt động", "Nhân viên kho mẫu", "Nhân viên kho", "Hoạt động"),
                new SampleRow(null, "Hoạt động", "Kế toán mẫu", "Kế toán", "Hoạt động"),
                new SampleRow(null, "Đã khóa", "Tài khoản mẫu đã khóa", "Nhân viên bán hàng / pha chế", "Đã khóa")
            };
            return new SamplePage("Xem vai trò và trạng thái truy cập của hồ sơ nhân viên mẫu.",
                new[] { "Họ và tên", "Vai trò", "Trạng thái" }, () => rows);
        }

        private SamplePage AccountingList(string description, string[] kinds, SampleAction create = null)
        {
            return new SamplePage(description, new[] { "Chứng từ", "Loại", "Ngày ghi", "Liên kết nghiệp vụ", "Số tiền" },
                () => ReadEntries(kinds))
            {
                FilterDates = true, FilterMode = true, FilterLabel = "Loại chứng từ", Create = create,
                Actions = row => EntryActions((AccountingEntry)row.Record)
            };
        }

        private SamplePage Report(string description, string[] kinds, Func<IReadOnlyList<SampleRow>, string[]> summary)
        {
            SamplePage page = AccountingList(description, kinds);
            page.Export = true;
            page.Summary = summary;
            return page;
        }

        private IEnumerable<SampleRow> ReadEntries(string[] kinds)
        {
            return entries.Where(item => kinds.Contains(item.Kind)).OrderByDescending(item => item.At)
                .Select(item =>
                {
                    string source = string.Join(" · ", new[] { item.Order?.Code, item.Related, item.Note }
                        .Where(value => !string.IsNullOrEmpty(value)));
                    return new SampleRow(item, item.Kind, item.Code, item.Kind, When(item.At), source, Money(item.Amount))
                    {
                        Date = item.At.Date,
                        Simulated = item.Order?.Simulated == true,
                        CsvCells = new[] { item.Code, item.Kind, item.At.ToString("yyyy-MM-dd HH:mm", CultureInfo.InvariantCulture),
                            source, item.Amount.ToString(CultureInfo.InvariantCulture) }
                    };
                });
        }

        private IEnumerable<SampleAction> EntryActions(AccountingEntry entry)
        {
            yield return SampleDialogs.View("Chi tiết chứng từ", EntryDetail(entry));
            if (entry.Order != null && entry.Kind != Invoice)
            {
                AccountingEntry invoice = entries.FirstOrDefault(item => item.Order == entry.Order && item.Kind == Invoice);
                if (invoice != null) yield return SampleDialogs.View("Hóa đơn nội bộ", EntryDetail(invoice));
            }
            if (entry.Kind == Cost || entry.Kind == Waste)
            {
                yield return SampleDialogs.View("Dòng xuất đã ghi", MovementForm(
                    movements.Where(item => item.Type == Out && item.Code == entry.Order.Code), entry.Order.Code));
            }
        }

        private SampleForm EntryDetail(AccountingEntry entry)
        {
            if (entry.Kind == Invoice)
            {
                var rows = entry.Order.Lines.Select(line => new[]
                {
                    line.Name, line.Options, line.Quantity.ToString(CultureInfo.InvariantCulture), Money(line.Total)
                }).ToList();
                foreach (AccountingEntry adjustment in entries.Where(item => item.Order == entry.Order && item.Kind == Rebate))
                {
                    rows.Add(new[] { adjustment.Code, adjustment.Note + " · " + adjustment.Related, "Giảm trừ", Money(adjustment.Amount) });
                }
                return new SampleForm(entry.Code, "Đơn " + entry.Order.Code + " · " + When(entry.At)
                    + Environment.NewLine + "Tổng hóa đơn gốc " + Money(entry.Amount))
                {
                    Columns = new[] { "Món hoặc điều chỉnh", "Chi tiết", "Số lượng", "Số tiền" }, Rows = rows.ToArray()
                };
            }

            return new SampleForm(entry.Code, entry.Kind + " · " + When(entry.At) + Environment.NewLine + Money(entry.Amount))
            {
                Columns = new[] { "Đơn", "Nguồn", "Diễn giải" },
                Rows = new[] { new[] { entry.Order?.Code ?? "—", entry.Related ?? "—", entry.Note ?? "—" } }
            };
        }

        private static string[] ProfitSummary(IReadOnlyList<SampleRow> rows)
        {
            long net = Sum(rows, Revenue) - Sum(rows, Rebate);
            long gross = net - Sum(rows, Cost);
            long money = Sum(rows, Collected) - Sum(rows, Refunded) - Sum(rows, SupplierPayment) - Sum(rows, OperatingPayment);
            return new[]
            {
                "Doanh thu thuần " + Money(net), "Lãi gộp " + Money(gross),
                "Chi phí " + Money(Sum(rows, Expense)), "Hao tổn " + Money(Sum(rows, Waste)),
                "Lãi sau chi phí " + Money(gross - Sum(rows, Expense) - Sum(rows, Waste)), "Dòng tiền ròng " + Money(money)
            };
        }

        private static long Sum(IEnumerable<SampleRow> rows, string kind) =>
            rows.Select(row => (AccountingEntry)row.Record).Where(item => item.Kind == kind).Sum(item => item.Amount);

        private SampleForm ExpenseForm()
        {
            return new SampleForm("Ghi nhận chi phí vận hành", "Ghi chi phí theo ngày của kịch bản mẫu.")
            {
                Fields = new[] { new SampleField("Nhóm chi phí", "", 80), new SampleField("Số tiền (₫)", "", 19),
                    new SampleField("Ngày ghi nhận") { Date = Day }, new SampleField("Diễn giải", "", 250) },
                SaveLabel = "Ghi nhận chi phí",
                Save = values =>
                {
                    var f = values.Fields;
                    if (f[0].Length == 0 || f[3].Length == 0) return "Nhập nhóm chi phí và diễn giải.";
                    if (!TryMoney(f[1], out long amount)) return "Nhập số nguyên VND dương.";
                    DateTime date = DateTime.ParseExact(f[2], "yyyy-MM-dd", CultureInfo.InvariantCulture);
                    if (date > Day || date.Year < 2000) return "Ngày ghi nhận phải nằm trong khoảng từ năm 2000 đến ngày mẫu.";
                    Add(Expense, "CP-MAU" + (entries.Count + 1).ToString("00"), amount, date.AddHours(11), null, null, f[0] + " · " + f[3]);
                    return null;
                }
            };
        }

        private SampleForm DisbursementForm(string expenseCode = null)
        {
            return new SampleForm("Ghi phiếu chi", "Chọn nghiệp vụ và nhập mã chứng từ nguồn đã ghi sổ.")
            {
                Fields = new[] { Choice("Nghiệp vụ", expenseCode == null ? SupplierPayment : OperatingPayment, new[] { SupplierPayment, OperatingPayment }),
                    new SampleField("Mã phiếu nhập hoặc chi phí", expenseCode ?? ""), new SampleField("Số tiền (₫)", "", 19),
                    Choice("Xác nhận đã chi", "Chưa xác nhận", new[] { "Chưa xác nhận", "Đã chi trả" }) },
                SaveLabel = "Ghi phiếu chi",
                Save = values =>
                {
                    var f = values.Fields;
                    if (f[3] != "Đã chi trả") return "Vui lòng xác nhận khoản tiền đã chi.";
                    if (!TryMoney(f[2], out long amount)) return "Nhập số nguyên VND dương.";
                    string code = f[1].ToUpperInvariant();
                    long? total = f[0] == SupplierPayment
                        ? purchases.FirstOrDefault(item => item.Code == code && item.Status == Posted)?.Total
                        : entries.FirstOrDefault(item => item.Kind == Expense && item.Code == code)?.Amount;
                    if (!total.HasValue) return "Không tìm thấy chứng từ nguồn đã ghi sổ.";
                    long paid = entries.Where(item => item.Kind == f[0] && item.Related == code).Sum(item => item.Amount);
                    if (amount > total.Value - paid) return "Số tiền vượt số dư chứng từ nguồn.";
                    Add(f[0], "PC-MAU" + (entries.Count + 1).ToString("00"), amount, Moment, null, code, "Chi theo chứng từ nguồn");
                    return null;
                }
            };
        }

        public IEnumerable<SampleAction> OrderActions(PreviewOrder order)
        {
            bool beforePreparation = order.Status == Pending || order.Status == Accepted;
            if (order.Status == Pending) yield return Next(order, "Tiếp nhận đơn", Accepted);
            if (order.Status == Accepted && order.Collected - order.Refunded == order.Total)
                yield return Next(order, "Bắt đầu pha chế", Preparing);
            if (order.Status == Preparing) yield return Next(order, "Đã pha chế xong", Ready);
            if (order.Status == Ready) yield return Next(order, "Xác nhận đã phục vụ", Served);
            if (order.Status == Served && order.Collected - order.Refunded == order.Total)
                yield return Next(order, "Hoàn thành đơn", Completed);

            if (beforePreparation && order.Collected == 0)
            {
                yield return SampleDialogs.Confirm("Ghi nhận thu tiền mặt", "Xác nhận đã nhận " + Money(order.Total) + " cho " + order.Code + ".", () =>
                {
                    if (order.Collected != 0) return "Đơn đã được ghi nhận thanh toán.";
                    order.CollectCash();
                    Add(Collected, "PT-" + order.Code, order.Total, Moment, order, null, "Tiền mặt");
                    return null;
                });
            }

            int remaining = order.Collected - order.Refunded;
            if (remaining > 0 && (order.Status == Completed || (beforePreparation && remaining > 1)))
                yield return SampleDialogs.Edit(order.Status == Completed ? "Hoàn tiền" : "Hoàn một phần", RefundForm(order, false));

            if (order.Status != Completed && order.Status != CancelOrder)
                yield return SampleDialogs.Edit(remaining == 0 ? "Hủy đơn" : "Hoàn tiền và hủy đơn", RefundForm(order, true));

            AccountingEntry invoice = entries.FirstOrDefault(item => item.Kind == Invoice && item.Order == order);
            if (invoice != null) yield return SampleDialogs.View("Hóa đơn nội bộ", EntryDetail(invoice));
        }

        private SampleAction Next(PreviewOrder order, string label, string next)
        {
            string expected = order.Status;
            return SampleDialogs.Confirm(label, "Đơn " + order.Code + ". Trạng thái sau xác nhận: " + next + ".", () =>
            {
                if (order.Status != expected) return "Trạng thái đơn đã thay đổi. Hãy mở lại thao tác.";
                if ((next == Preparing || next == Completed) && order.Collected - order.Refunded != order.Total)
                    return "Đơn chưa thu đủ tổng tiền.";
                DateTime at = Moment;
                if (next == Preparing)
                {
                    if (!holds.TryGetValue(order, out List<StockLine> stock) ||
                        stock.Any(line => line.Item.OnHand < line.Quantity))
                        return "Không đủ tồn thực tế cho các dòng đang giữ.";
                    Issue(order, stock, at, true);
                }
                if (next == Completed) BookSale(order, at);
                order.Move(next, at, "Nhân viên mẫu");
                return null;
            });
        }

        private SampleForm RefundForm(PreviewOrder order, bool cancel)
        {
            int balance = order.Collected - order.Refunded;
            string expected = order.Status;
            string title = cancel ? balance == 0 ? "Hủy đơn" : "Hoàn tiền và hủy đơn" : "Hoàn tiền";
            return new SampleForm(title, "Đơn " + order.Code + " · Số còn có thể hoàn " + Money(balance))
            {
                Fields = cancel
                    ? new[] { new SampleField("Lý do", "", 250) }
                    : new[] { new SampleField("Lý do", "", 250), new SampleField("Số tiền hoàn (₫)", "", 19) },
                SaveLabel = "Xác nhận",
                Save = values =>
                {
                    if (order.Status != expected || order.Collected - order.Refunded != balance)
                        return "Đơn hoặc số dư đã thay đổi. Hãy mở lại thao tác.";
                    string reason = values.Fields[0];
                    if (reason.Length == 0) return "Vui lòng nhập lý do.";
                    long amount = balance;
                    if (!cancel && (!TryMoney(values.Fields[1], out amount) || amount > balance ||
                        (order.Status != Completed && amount == balance))) return "Số tiền hoàn vượt mức cho phép.";

                    DateTime at = Moment;
                    if (amount > 0)
                    {
                        order.Refund((int)amount);
                        string voucher = "PC-MAU" + (entries.Count + 1).ToString("00");
                        Add(Refunded, voucher, amount, at, order, null, reason);
                        if (order.Status == Completed)
                            Add(Rebate, "DC-" + voucher, amount, at, order, voucher, reason);
                    }
                    if (cancel)
                    {
                        if (holds.TryGetValue(order, out List<StockLine> stock))
                        {
                            foreach (StockLine line in stock) line.Item.Reserved -= line.Quantity;
                            holds.Remove(order);
                        }
                        long issued = IssuedValue(order);
                        if (issued > 0) Add(Waste, "HT-" + order.Code, issued, at, order, order.Code, reason);
                        order.Move(CancelOrder, at, reason);
                    }
                    return null;
                }
            };
        }

        private void Issue(PreviewOrder order, List<StockLine> stock, DateTime at, bool release)
        {
            foreach (StockLine line in stock)
            {
                if (release) line.Item.Reserved -= line.Quantity;
                line.Item.OnHand -= line.Quantity;
                movements.Add(new Movement(line.Item, Out, -line.Quantity, line.Item.Cost, order.Code, at));
            }
            if (release) holds.Remove(order);
        }

        private long IssuedValue(PreviewOrder order) =>
            movements.Where(item => item.Type == Out && item.Code == order.Code).Sum(item => item.Value);

        private void BookSale(PreviewOrder order, DateTime at)
        {
            string code = "HD-" + order.Code;
            Add(Invoice, code, order.Total, at, order, null, null);
            Add(Revenue, code, order.Total, at, order, code, null);
            Add(Cost, "GV-" + order.Code, IssuedValue(order), at, order, code, null);
        }

        private void Add(string kind, string code, long amount, DateTime at, PreviewOrder order, string related, string note)
        {
            entries.Add(new AccountingEntry { Code = code, Kind = kind, Amount = amount, At = at, Order = order, Related = related, Note = note });
        }

        private static bool TryMoney(string text, out long value)
        {
            return long.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out value) &&
                value > 0 && value <= 1000000000000000L;
        }

        public string[] DashboardValues()
        {
            var actual = entries.Where(row => row.Order?.Simulated != true).ToLookup(row => row.Kind);
            long revenue = actual[Revenue].Sum(row => row.Amount);
            long rebates = actual[Rebate].Sum(row => row.Amount);
            long collected = actual[Collected].Sum(row => row.Amount) - actual[Refunded].Sum(row => row.Amount);
            long cost = actual[Cost].Sum(row => row.Amount);
            return new[] { Money(revenue), Money(collected), Orders.Count.ToString(CultureInfo.InvariantCulture), Money(cost), Money(revenue - rebates - cost) };
        }

        public KeyValuePair<DateTime, long>[] RecentRevenue()
        {
            var sales = entries.Where(row => row.Order?.Simulated != true && (row.Kind == Revenue || row.Kind == Rebate))
                .ToLookup(row => row.At.Date);
            var last = sales.Select(group => group.Key).DefaultIfEmpty(Day).Max();
            return Enumerable.Range(0, 7).Select(offset =>
            {
                var date = last.AddDays(offset - 6);
                return new KeyValuePair<DateTime, long>(date, sales[date].Sum(row => row.Kind == Rebate ? -row.Amount : row.Amount));
            }).ToArray();
        }

        private sealed class AccountingEntry
        {
            public string Code, Kind, Related, Note;
            public long Amount;
            public DateTime At;
            public PreviewOrder Order;
        }
    }
}
