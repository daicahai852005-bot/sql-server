using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;

namespace HienCoffee.Staff
{
    internal sealed class PreviewOrder
    {
        private const string SampleQr = "QR";
        public static readonly CultureInfo Vietnamese = CultureInfo.GetCultureInfo("vi-VN");

        public static IReadOnlyList<PreviewOrder> CreateSamples() => new[]
        {
            new PreviewOrder("H-DEMO01", "B03", SampleTime(45), "Chưa thanh toán", null,
                new[] { new PreviewOrderLine("Cà phê sữa", "Lớn · Ít đá · 1 × Thạch cà phê (6.000 ₫)", "Đem ra bàn", 1, 40000, 6000) }),
            new PreviewOrder("H-DEMO02", "B04", SampleTime(39), "Đã thanh toán", "Tiền mặt",
                new[] { new PreviewOrderLine("Cà phê sữa", "Vừa · Đá mặc định", null, 2, 35000) },
                new PreviewOrderEvent("Đã tiếp nhận", SampleTime(40), "Nhân viên mẫu")),
            new PreviewOrder("H-DEMO03", "B02", SampleTime(32), "Đã thanh toán", SampleQr,
                new[] { new PreviewOrderLine("Bạc xỉu", "Vừa · Ít đá", null, 1, 40000) },
                new PreviewOrderEvent("Đã tiếp nhận", SampleTime(33), "Nhân viên mẫu"),
                new PreviewOrderEvent("Đang pha chế", SampleTime(35), "Nhân viên mẫu")),
            new PreviewOrder("H-DEMO04", "B01", SampleTime(15), "Đã thanh toán", "Tiền mặt",
                new[] { new PreviewOrderLine("Cà phê sữa", "Vừa · Đá mặc định", null, 1, 35000) },
                new PreviewOrderEvent("Đã tiếp nhận", SampleTime(16), "Nhân viên mẫu"),
                new PreviewOrderEvent("Đang pha chế", SampleTime(18), "Nhân viên mẫu"),
                new PreviewOrderEvent("Chờ phục vụ", SampleTime(21), "Nhân viên mẫu"),
                new PreviewOrderEvent("Đã phục vụ", SampleTime(22), "Nhân viên mẫu"),
                new PreviewOrderEvent("Hoàn thành", SampleTime(23), "Nhân viên mẫu")),
            new PreviewOrder("H-DEMO05", "B04", SampleTime(5), "Đã hoàn tiền", SampleQr,
                new[] { new PreviewOrderLine("Trà đào cam sả", "Vừa · Ít đá", null, 1, 50000) },
                new PreviewOrderEvent("Đã hủy", SampleTime(8), "Khách đổi ý"))
        };

        private readonly List<PreviewOrderEvent> timeline;

        private static DateTime SampleTime(int minute)
        {
            return new DateTime(2026, 12, 3, 10, minute, 0);
        }

        public PreviewOrder(string code, string table, DateTime createdAt, string payment, string paymentMethod,
            PreviewOrderLine[] lines, params PreviewOrderEvent[] laterEvents)
        {
            Code = code;
            Table = table;
            CreatedAt = createdAt;
            Collected = paymentMethod == null ? 0 : lines.Sum(line => line.Total);
            Refunded = payment == "Đã hoàn tiền" ? Collected : 0;
            PaymentMethod = paymentMethod;
            Lines = lines;
            timeline = new[] { new PreviewOrderEvent("Chờ tiếp nhận", createdAt) }.Concat(laterEvents).ToList();
        }

        public string Code { get; }
        public string Table { get; }
        public DateTime CreatedAt { get; }
        public string Status => Timeline[Timeline.Count - 1].Status;
        public int Collected { get; private set; }
        public int Refunded { get; private set; }
        public string PaymentMethod { get; private set; }
        public bool Simulated => PaymentMethod == SampleQr;
        public string Payment
        {
            get
            {
                if (Collected == 0) return "Chưa thanh toán";
                if (Refunded == Collected) return "Đã hoàn tiền";
                return Refunded > 0 ? "Đã hoàn một phần" : "Đã thanh toán";
            }
        }

        public void CollectCash()
        {
            PaymentMethod = "Tiền mặt";
            Collected = Total;
        }

        public void Refund(int amount)
        {
            Refunded += amount;
        }

        public void Move(string status, DateTime at, string note)
        {
            timeline.Add(new PreviewOrderEvent(status, at, note));
        }
        public IReadOnlyList<PreviewOrderLine> Lines { get; }
        public IReadOnlyList<PreviewOrderEvent> Timeline => timeline;
        public int Total => Lines.Sum(line => line.Total);

        public static string FormatAmount(int amount)
        {
            return amount.ToString("N0", Vietnamese) + " ₫";
        }
    }

    internal sealed class PreviewOrderLine
    {
        public PreviewOrderLine(string name, string options, string note, int quantity, int unitPrice, int extrasPerUnit = 0)
        {
            Name = name;
            Options = options;
            Note = note;
            Quantity = quantity;
            UnitPrice = unitPrice;
            ExtrasPerUnit = extrasPerUnit;
        }

        public string Name { get; }
        public string Options { get; }
        public string Note { get; }
        public int Quantity { get; }
        public int UnitPrice { get; }
        public int ExtrasPerUnit { get; }
        public int Total => Quantity * (UnitPrice + ExtrasPerUnit);
    }

    internal sealed class PreviewOrderEvent
    {
        public PreviewOrderEvent(string status, DateTime time, string note = null)
        {
            Status = status;
            Time = time;
            Note = note;
        }

        public string Status { get; }
        public DateTime Time { get; }
        public string Note { get; }
    }
}
