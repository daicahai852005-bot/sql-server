using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class ProductSizesForm
    {
        private TableLayoutPanel layout;
        private Label titleLabel;
        private Label previewLabel;
        private MenuOptionsView sizesView;
        private Button closeButton;

        private void InitializeComponent()
        {
            this.layout = new TableLayoutPanel();
            this.titleLabel = new Label();
            this.previewLabel = new Label();
            this.sizesView = new MenuOptionsView();
            this.closeButton = new StaffButton();
            this.SuspendLayout();
            this.layout.SuspendLayout();

            this.layout.ColumnCount = 1;
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.layout.Controls.Add(this.titleLabel, 0, 0);
            this.layout.Controls.Add(this.previewLabel, 0, 1);
            this.layout.Controls.Add(this.sizesView, 0, 2);
            this.layout.Controls.Add(this.closeButton, 0, 3);
            this.layout.Dock = DockStyle.Fill;
            this.layout.Name = "layout";
            this.layout.Padding = new Padding(20, 13, 20, 12);
            this.layout.RowCount = 4;
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 44F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 33F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 48F));

            this.titleLabel.AutoEllipsis = true;
            this.titleLabel.Dock = DockStyle.Fill;
            this.titleLabel.Font = new Font("Georgia", 20F, FontStyle.Bold);
            this.titleLabel.Margin = new Padding(0);
            this.titleLabel.Name = "titleLabel";
            this.titleLabel.Text = "Kích cỡ";
            this.titleLabel.TextAlign = ContentAlignment.MiddleLeft;

            this.previewLabel.Dock = DockStyle.Fill;
            this.previewLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.previewLabel.Margin = new Padding(0);
            this.previewLabel.Name = "previewLabel";
            this.previewLabel.Text = "Quản lý phụ thu và trạng thái kích cỡ · Dữ liệu mẫu";

            this.sizesView.Dock = DockStyle.Fill;
            this.sizesView.Margin = new Padding(0);
            this.sizesView.Name = "sizesView";

            this.closeButton.Anchor = AnchorStyles.Right;
            this.closeButton.BackColor = Color.FromArgb(62, 39, 35);
            this.closeButton.DialogResult = DialogResult.Cancel;
            this.closeButton.FlatAppearance.BorderSize = 0;
            this.closeButton.FlatStyle = FlatStyle.Flat;
            this.closeButton.ForeColor = Color.White;
            this.closeButton.Name = "closeButton";
            this.closeButton.Size = new Size(94, 34);
            this.closeButton.Text = "Đóng";
            this.closeButton.UseVisualStyleBackColor = false;

            this.AutoScaleDimensions = new SizeF(96F, 96F);
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.BackColor = Color.FromArgb(251, 248, 243);
            this.CancelButton = this.closeButton;
            this.ClientSize = new Size(645, 455);
            this.Controls.Add(this.layout);
            this.Font = new Font("Segoe UI", 10F);
            this.ForeColor = Color.FromArgb(62, 39, 35);
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.MinimumSize = new Size(530, 370);
            this.Name = "ProductSizesForm";
            this.ShowInTaskbar = false;
            this.StartPosition = FormStartPosition.CenterParent;
            this.Text = "Kích cỡ — Biển Cà Phê";
            this.layout.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
