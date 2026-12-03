
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Reflection;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal static class StaffStyle
    {
        public static readonly Color Espresso = Color.FromArgb(62, 39, 35);
        public static readonly Color Paper = Color.FromArgb(249, 246, 241);
        public static readonly Color Cream = Color.FromArgb(243, 232, 219);
        public static readonly Color Muted = Color.FromArgb(109, 96, 88);
        public static readonly Color Border = Color.FromArgb(228, 218, 206);
        public static readonly Color Accent = Color.FromArgb(156, 75, 52);

        private static readonly string[] icons =
        {
            "Coffee", "LayoutDashboard", "ShoppingBag", "ClipboardList", "Table2", "QrCode", "Tags", "CirclePlus",
            "CookingPot", "Package", "Truck", "PackagePlus", "Boxes", "Receipt", "Banknote", "FileText", "BookOpen",
            "TrendingUp", "TrendingDown", "ChartNoAxesCombined", "PackageOpen", "Users", "Settings", "Wallet", "RefreshCw", "Search"
        };

        private static readonly Dictionary<string, string> sectionIcons = new Dictionary<string, string>
        {
            ["Bảng điều khiển"] = "LayoutDashboard", ["Bán tại quầy"] = "ShoppingBag", ["Đơn hàng"] = "ClipboardList",
            ["Quản lý bàn"] = "Table2", ["Mã QR"] = "QrCode", ["Đồ uống"] = "Coffee", ["Danh mục"] = "Tags",
            ["Topping"] = "CirclePlus", ["Công thức"] = "CookingPot", ["Nguyên liệu"] = "Package",
            ["Nhà cung cấp"] = "Truck", ["Phiếu nhập"] = "PackagePlus", ["Biến động kho"] = "Boxes",
            ["Hóa đơn"] = "Receipt", ["Phiếu thu"] = "Banknote", ["Phiếu chi"] = "FileText",
            ["Chi phí"] = "BookOpen", ["Doanh thu"] = "TrendingUp", ["Giá vốn"] = "TrendingDown",
            ["Lợi nhuận"] = "ChartNoAxesCombined", ["Tồn kho"] = "PackageOpen", ["Danh sách nhân viên"] = "Users", ["Cài đặt"] = "Settings"
        };

        private static readonly Dictionary<string, Bitmap> bitmaps = new Dictionary<string, Bitmap>();
        private static Bitmap sprite;

        public static Image Icon(string name, bool light = false)
        {
            int index = Array.IndexOf(icons, name);
            if (index < 0) return null;
            string key = name + (light ? "Light" : "");
            if (!bitmaps.TryGetValue(key, out Bitmap icon))
            {
                const int cell = 40;
                if (sprite == null)
                {
                    using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("HienCoffee.Staff.Assets.staff-icons.png"))
                    using (var bitmap = new Bitmap(stream))
                    {
                        sprite = new Bitmap(bitmap);
                    }
                }

                icon = sprite.Clone(new Rectangle(index * cell, light ? cell : 0, cell, cell), sprite.PixelFormat);
                bitmaps.Add(key, icon);
            }
            return icon;
        }

        public static Image SectionIcon(string title) =>
            sectionIcons.TryGetValue(title, out string symbol) ? Icon(symbol) : null;

        public static Label Caption(string value, float size, bool bold = false, Color? color = null)
        {
            return new Label
            {
                Dock = DockStyle.Fill, Font = new Font("Segoe UI", size, bold ? FontStyle.Bold : FontStyle.Regular),
                Text = value, ForeColor = color ?? Espresso, BackColor = Color.Transparent,
                TextAlign = ContentAlignment.MiddleLeft, Margin = new Padding(0)
            };
        }

        public static PictureBox Symbol(string icon, bool light = false)
        {
            return new PictureBox
            {
                Image = Icon(icon, light), SizeMode = PictureBoxSizeMode.Zoom,
                Size = new Size(18, 18), TabStop = false, BackColor = Color.Transparent
            };
        }

        public static Button ActionButton(string text, bool primary = false)
        {
            var button = new Button
            {
                AutoSize = true, Height = 31, Text = text, UseVisualStyleBackColor = false,
                BackColor = primary ? Espresso : Color.White, ForeColor = primary ? Color.White : Espresso,
                FlatStyle = FlatStyle.Flat, Padding = new Padding(9, 0, 9, 0), Margin = new Padding(0, 0, 7, 5)
            };
            button.FlatAppearance.BorderColor = primary ? Espresso : Border;
            return button;
        }

        public static void StyleGrid(DataGridView grid)
        {
            grid.BackgroundColor = Color.White;
            grid.GridColor = Border;
            grid.BorderStyle = BorderStyle.None;
            grid.CellBorderStyle = DataGridViewCellBorderStyle.SingleHorizontal;
            grid.ColumnHeadersBorderStyle = DataGridViewHeaderBorderStyle.Single;
            grid.EnableHeadersVisualStyles = false;
            grid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(245, 241, 235);
            grid.ColumnHeadersDefaultCellStyle.ForeColor = Muted;
            grid.ColumnHeadersDefaultCellStyle.SelectionBackColor = grid.ColumnHeadersDefaultCellStyle.BackColor;
            grid.ColumnHeadersHeight = 31;
            grid.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.DisableResizing;
            grid.ColumnHeadersDefaultCellStyle.Padding = new Padding(6, 2, 6, 2);
            grid.ColumnHeadersDefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleLeft;
            grid.DefaultCellStyle.Padding = new Padding(6, 4, 6, 4);
            grid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            grid.DefaultCellStyle.SelectionBackColor = Cream;
            grid.DefaultCellStyle.SelectionForeColor = Espresso;
            grid.AlternatingRowsDefaultCellStyle.BackColor = Color.FromArgb(252, 250, 247);
            grid.RowTemplate.Height = 31;
        }

        public static GraphicsPath RoundedRectangle(Rectangle bounds, int radius)
        {
            var path = new GraphicsPath();
            int diameter = Math.Min(radius * 2, Math.Min(bounds.Width, bounds.Height));
            if (diameter < 2)
            {
                path.AddRectangle(bounds);
                return path;
            }

            path.AddArc(bounds.Left, bounds.Top, diameter, diameter, 180, 90);
            path.AddArc(bounds.Right - diameter, bounds.Top, diameter, diameter, 270, 90);
            path.AddArc(bounds.Right - diameter, bounds.Bottom - diameter, diameter, diameter, 0, 90);
            path.AddArc(bounds.Left, bounds.Bottom - diameter, diameter, diameter, 90, 90);
            path.CloseFigure();
            return path;
        }
    }

    internal sealed class StaffCard : Panel
    {
        public StaffCard(Color? color = null, Color? border = null)
        {
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.ResizeRedraw |
                ControlStyles.SupportsTransparentBackColor | ControlStyles.UserPaint, true);
            BackColor = Color.Transparent;
            FillColor = color ?? Color.White;
            BorderColor = border ?? StaffStyle.Border;
            Padding = new Padding(12);
        }

        public Color FillColor { get; }
        public Color BorderColor { get; }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            base.OnPaintBackground(e);
            if (Width < 2 || Height < 2) return;

            var previous = e.Graphics.SmoothingMode;
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (var path = StaffStyle.RoundedRectangle(new Rectangle(0, 0, Width - 1, Height - 1), 11))
            using (var fill = new SolidBrush(FillColor))
            using (var outline = new Pen(BorderColor))
            {
                e.Graphics.FillPath(fill, path);
                e.Graphics.DrawPath(outline, path);
            }
            e.Graphics.SmoothingMode = previous;
        }
    }
}
