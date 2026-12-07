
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
        public static readonly Color ControlBorder = Color.FromArgb(158, 133, 113);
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
            ["Lợi nhuận"] = "ChartNoAxesCombined", ["Tồn kho"] = "PackageOpen", ["Quản lý tài khoản"] = "Users", ["Cài đặt"] = "Settings"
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
            var button = new StaffButton
            {
                AutoSize = true, Height = 31, Text = text, UseVisualStyleBackColor = false,
                BackColor = primary ? Espresso : Color.White, ForeColor = primary ? Color.White : Espresso,
                FlatStyle = FlatStyle.Flat, Padding = new Padding(9, 0, 9, 0), Margin = new Padding(0, 0, 7, 5)
            };
            button.FlatAppearance.BorderColor = primary ? Espresso : ControlBorder;
            return button;
        }

        public static StaffCard InputFrame(Control input)
        {
            int height = Math.Max(32, input.Height + 8);
            var frame = new StaffCard(border: ControlBorder)
            {
                Size = new Size(input.Width, height), Margin = input.Margin,
                Padding = new Padding(8, 3, 8, 3), CornerRadius = 7
            };

            if (input is TextBoxBase text) text.BorderStyle = BorderStyle.None;
            if (input is ComboBox combo) combo.FlatStyle = FlatStyle.Flat;
            if (input is DateTimePicker)
            {
                input.SizeChanged += TrimDateBorder;
                TrimDateBorder(input, EventArgs.Empty);
            }
            input.Anchor = AnchorStyles.Left | AnchorStyles.Right;
            input.Margin = new Padding(0);
            var slot = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 1, RowCount = 1, Margin = new Padding(0)
            };
            slot.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            slot.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            slot.Controls.Add(input, 0, 0);
            frame.Controls.Add(slot);
            return frame;
        }

        private static void TrimDateBorder(object sender, EventArgs args)
        {
            var date = (DateTimePicker)sender;
            var inside = date.ClientRectangle;
            inside.Inflate(-2, -2);
            if (inside.Width <= 0 || inside.Height <= 0) return;

            var previous = date.Region;
            date.Region = new Region(inside);
            previous?.Dispose();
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

        public static void PaintFrame(Graphics graphics, Rectangle bounds, int radius, Color background, Color border)
        {
            var previous = graphics.SmoothingMode;
            graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (var shape = RoundedRectangle(bounds, radius))
            using (var fill = new SolidBrush(background))
            using (var outline = new Pen(border))
            {
                graphics.FillPath(fill, shape);
                graphics.DrawPath(outline, shape);
            }
            graphics.SmoothingMode = previous;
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

    internal sealed class StaffConfirmationDialog : Form
    {
        private const int Radius = 16;

        public StaffConfirmationDialog(string title, string detail, string action)
        {
            Text = title;
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.CenterParent;
            ShowInTaskbar = false;
            DoubleBuffered = true;
            AutoScaleDimensions = new SizeF(96F, 96F);
            AutoScaleMode = AutoScaleMode.Dpi;
            Font = new Font("Segoe UI", 10F);
            BackColor = StaffStyle.Paper;

            var heading = StaffStyle.Caption(title, 17F, true);
            var message = StaffStyle.Caption(detail, 10.5F, false, StaffStyle.Muted);
            var mark = new StaffCard(StaffStyle.Cream, StaffStyle.Cream)
            {
                Size = new Size(38, 38), CornerRadius = 11, Margin = new Padding(0),
                Anchor = AnchorStyles.Top | AnchorStyles.Left, Padding = new Padding(7)
            };
            var symbol = StaffStyle.Symbol("Coffee");
            symbol.Dock = DockStyle.Fill;
            mark.Controls.Add(symbol);

            var cancel = StaffStyle.ActionButton("Quay lại");
            var confirm = StaffStyle.ActionButton(action, true);
            cancel.DialogResult = DialogResult.Cancel;
            confirm.DialogResult = DialogResult.Yes;
            cancel.TabIndex = 0;
            confirm.TabIndex = 1;
            cancel.Margin = new Padding(0, 0, 8, 0);
            confirm.Margin = new Padding(0);
            foreach (var button in new[] { cancel, confirm })
            {
                button.AutoSize = false;
                button.Font = Font;
                button.Padding = new Padding(8, 0, 8, 0);
                int minimumWidth = button == confirm ? 132 : 104;
                button.Size = new Size(Math.Max(minimumWidth, TextRenderer.MeasureText(button.Text, button.Font).Width + 36), 38);
            }

            var footer = new FlowLayoutPanel
            {
                Dock = DockStyle.Fill, FlowDirection = FlowDirection.RightToLeft,
                WrapContents = false, Margin = new Padding(0)
            };
            footer.Controls.Add(confirm);
            footer.Controls.Add(cancel);

            const int width = 460;
            const int inset = 22;
            const int markColumn = 52;
            var textArea = new Size(width - inset * 2 - markColumn, 0);
            heading.UseMnemonic = message.UseMnemonic = false;
            message.TextAlign = ContentAlignment.TopLeft;
            int titleHeight = heading.GetPreferredSize(textArea).Height;
            int messageHeight = message.GetPreferredSize(textArea).Height;

            var layout = new TableLayoutPanel
            {
                Dock = DockStyle.Fill, ColumnCount = 2, RowCount = 3, Padding = new Padding(inset),
                BackColor = Color.Transparent
            };
            layout.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, markColumn));
            layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, titleHeight + 7));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, messageHeight + 18));
            layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 38));
            layout.Controls.Add(mark, 0, 0);
            layout.SetRowSpan(mark, 2);
            layout.Controls.Add(heading, 1, 0);
            layout.Controls.Add(message, 1, 1);
            layout.Controls.Add(footer, 0, 2);
            layout.SetColumnSpan(footer, 2);
            Controls.Add(layout);
            ClientSize = new Size(width, inset * 2 + titleHeight + messageHeight + 63);

            AcceptButton = CancelButton = cancel;
            ActiveControl = cancel;
        }

        protected override void OnSizeChanged(EventArgs e)
        {
            base.OnSizeChanged(e);
            if (ClientSize.IsEmpty) return;

            using (var shape = StaffStyle.RoundedRectangle(ClientRectangle, CornerRadius))
            {
                var previous = Region;
                Region = new Region(shape);
                previous?.Dispose();
            }
        }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            StaffStyle.PaintFrame(e.Graphics, new Rectangle(1, 1, Math.Max(0, Width - 3), Math.Max(0, Height - 3)),
                CornerRadius - 1, StaffStyle.Paper, StaffStyle.ControlBorder);
        }

        private int CornerRadius => (int)Math.Round(Radius * DeviceDpi / 96.0);
    }

    internal sealed class StaffButton : Button
    {
        public StaffButton()
        {
            FlatStyle = FlatStyle.Flat;
            FlatAppearance.BorderSize = 0;
        }

        protected override void OnSizeChanged(EventArgs e)
        {
            base.OnSizeChanged(e);
            if (Width <= 0 || Height <= 0) return;

            using (var shape = StaffStyle.RoundedRectangle(ClientRectangle, ButtonRadius))
            {
                var previous = Region;
                Region = new Region(shape);
                previous?.Dispose();
            }
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            if (Width < 4 || Height < 4) return;

            var state = e.Graphics.Save();
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            Color outline = FlatAppearance.BorderColor.IsEmpty ? StaffStyle.ControlBorder : FlatAppearance.BorderColor;
            // Keep the stroke inside the window region so the rounded corners remain continuous.
            using (var shape = StaffStyle.RoundedRectangle(new Rectangle(1, 1, Width - 3, Height - 3), ButtonRadius - 1))
            using (var border = new Pen(Enabled ? outline : StaffStyle.Border))
                e.Graphics.DrawPath(border, shape);
            e.Graphics.Restore(state);
        }

        private int ButtonRadius => Math.Max(6, (int)Math.Round(8 * DeviceDpi / 96.0));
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

        public int CornerRadius { get; set; } = 11;
        public Color FillColor { get; }
        public Color BorderColor { get; }

        protected override void OnPaintBackground(PaintEventArgs e)
        {
            base.OnPaintBackground(e);
            if (Width < 2 || Height < 2) return;

            StaffStyle.PaintFrame(e.Graphics, new Rectangle(0, 0, Width - 1, Height - 1), CornerRadius, FillColor, BorderColor);
        }
    }
}
