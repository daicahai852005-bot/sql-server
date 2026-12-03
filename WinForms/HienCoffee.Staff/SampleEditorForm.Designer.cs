using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class SampleEditorForm
    {
        private TableLayoutPanel layout;
        private Panel scroll;
        private TableLayoutPanel bodyGrid;
        private Label titleLabel;
        private Label descriptionLabel;
        private TableLayoutPanel fieldsGrid;
        private DataGridView detailGrid;
        private Label messageLabel;
        private FlowLayoutPanel footer;
        private Button saveButton;
        private Button closeButton;

        private void InitializeComponent()
        {
            this.layout = new TableLayoutPanel();
            this.scroll = new Panel();
            this.bodyGrid = new TableLayoutPanel();
            this.titleLabel = new Label();
            this.descriptionLabel = new Label();
            this.fieldsGrid = new TableLayoutPanel();
            this.detailGrid = new DataGridView();
            this.messageLabel = new Label();
            this.footer = new FlowLayoutPanel();
            this.saveButton = new StaffButton();
            this.closeButton = new StaffButton();
            this.SuspendLayout();
            this.layout.SuspendLayout();
            this.scroll.SuspendLayout();
            this.bodyGrid.SuspendLayout();

            this.layout.ColumnCount = 1;
            this.layout.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.layout.Controls.Add(this.titleLabel, 0, 0);
            this.layout.Controls.Add(this.scroll, 0, 1);
            this.layout.Controls.Add(this.messageLabel, 0, 2);
            this.layout.Controls.Add(this.footer, 0, 3);
            this.layout.Dock = DockStyle.Fill;
            this.layout.Padding = new Padding(20, 13, 20, 10);
            this.layout.Name = "layout";
            this.layout.RowCount = 4;
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 55F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 39F));
            this.layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 45F));

            this.titleLabel.AutoEllipsis = true;
            this.titleLabel.Dock = DockStyle.Fill;
            this.titleLabel.Font = new Font("Georgia", 19F, FontStyle.Bold);
            this.titleLabel.Name = "titleLabel";
            this.titleLabel.TextAlign = ContentAlignment.MiddleLeft;
            this.titleLabel.Text = "Chi tiết";

            this.scroll.AutoScroll = true;
            this.scroll.Controls.Add(this.bodyGrid);
            this.scroll.Dock = DockStyle.Fill;
            this.scroll.Margin = new Padding(0);
            this.scroll.Name = "scroll";

            this.bodyGrid.AutoSize = true;
            this.bodyGrid.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            this.bodyGrid.ColumnCount = 1;
            this.bodyGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.bodyGrid.Controls.Add(this.descriptionLabel, 0, 0);
            this.bodyGrid.Controls.Add(this.fieldsGrid, 0, 1);
            this.bodyGrid.Controls.Add(this.detailGrid, 0, 2);
            this.bodyGrid.Dock = DockStyle.Top;
            this.bodyGrid.Name = "bodyGrid";
            this.bodyGrid.RowCount = 3;
            this.bodyGrid.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            this.bodyGrid.RowStyles.Add(new RowStyle(SizeType.AutoSize));
            this.bodyGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 230F));

            this.descriptionLabel.AutoSize = true;
            this.descriptionLabel.Dock = DockStyle.Fill;
            this.descriptionLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.descriptionLabel.Margin = new Padding(2, 2, 3, 13);
            this.descriptionLabel.Name = "descriptionLabel";

            this.fieldsGrid.AutoSize = true;
            this.fieldsGrid.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            this.fieldsGrid.ColumnCount = 2;
            this.fieldsGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 39F));
            this.fieldsGrid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 61F));
            this.fieldsGrid.Dock = DockStyle.Top;
            this.fieldsGrid.Margin = new Padding(0, 0, 3, 9);
            this.fieldsGrid.Name = "fieldsGrid";

            this.detailGrid.AllowUserToAddRows = false;
            this.detailGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            this.detailGrid.BackgroundColor = Color.White;
            this.detailGrid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(245, 240, 232);
            this.detailGrid.Dock = DockStyle.Fill;
            this.detailGrid.EnableHeadersVisualStyles = false;
            this.detailGrid.GridColor = Color.FromArgb(228, 217, 203);
            this.detailGrid.Name = "detailGrid";
            this.detailGrid.RowTemplate.Height = 28;

            this.messageLabel.Dock = DockStyle.Fill;
            this.messageLabel.ForeColor = Color.FromArgb(160, 52, 49);
            this.messageLabel.Name = "messageLabel";
            this.messageLabel.TextAlign = ContentAlignment.MiddleLeft;

            this.footer.Controls.Add(this.saveButton);
            this.footer.Controls.Add(this.closeButton);
            this.footer.Dock = DockStyle.Fill;
            this.footer.FlowDirection = FlowDirection.RightToLeft;
            this.footer.Name = "footer";

            this.saveButton.BackColor = Color.FromArgb(62, 39, 35);
            this.saveButton.FlatStyle = FlatStyle.Flat;
            this.saveButton.ForeColor = Color.White;
            this.saveButton.Name = "saveButton";
            this.saveButton.AutoSize = true;
            this.saveButton.Size = new Size(120, 33);
            this.saveButton.Text = "Lưu bản mẫu";
            this.saveButton.Click += new System.EventHandler(this.saveButton_Click);

            this.closeButton.DialogResult = DialogResult.Cancel;
            this.closeButton.Name = "closeButton";
            this.closeButton.Size = new Size(85, 33);
            this.closeButton.Text = "Đóng";

            this.AutoScaleDimensions = new SizeF(96F, 96F);
            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.BackColor = Color.FromArgb(251, 248, 243);
            this.CancelButton = this.closeButton;
            this.ClientSize = new Size(690, 515);
            this.Controls.Add(this.layout);
            this.Font = new Font("Segoe UI", 10F);
            this.ForeColor = Color.FromArgb(62, 39, 35);
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.MinimumSize = new Size(530, 390);
            this.Name = "SampleEditorForm";
            this.ShowInTaskbar = false;
            this.StartPosition = FormStartPosition.CenterParent;
            this.Text = "Hiên Cà Phê — Bản mẫu";
            this.bodyGrid.ResumeLayout(false);
            this.scroll.ResumeLayout(false);
            this.scroll.PerformLayout();
            this.layout.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
