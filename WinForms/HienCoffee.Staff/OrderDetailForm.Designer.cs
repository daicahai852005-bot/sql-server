using System.Drawing;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    partial class OrderDetailForm
    {
        private TableLayoutPanel shell;
        private Panel scrollPanel;
        private TableLayoutPanel body;
        private Label orderTitle;
        private Label orderContext;
        private FlowLayoutPanel badges;
        private Label orderStatusLabel;
        private Label paymentStatusLabel;
        private Label previewLabel;
        private GroupBox itemsCard;
        private TableLayoutPanel totals;
        private Label totalLabel;
        private Label totalValue;
        private Label reservationLabel;
        private GroupBox paymentCard;
        private Label paymentSummary;
        private GroupBox timelineCard;
        private FlowLayoutPanel footer;
        private Button closeButton;
        private ComboBox orderActionInput;
        private Button applyActionButton;
        private DataGridView linesGrid;
        private DataGridViewTextBoxColumn productColumn;
        private DataGridViewTextBoxColumn optionsColumn;
        private DataGridViewTextBoxColumn quantityColumn;
        private DataGridViewTextBoxColumn unitPriceColumn;
        private DataGridViewTextBoxColumn lineTotalColumn;
        private DataGridView timelineGrid;
        private DataGridViewTextBoxColumn eventColumn;
        private DataGridViewTextBoxColumn eventTimeColumn;
        private DataGridViewTextBoxColumn eventNoteColumn;

        private void InitializeComponent()
        {
            this.shell = new TableLayoutPanel();
            this.scrollPanel = new Panel();
            this.body = new TableLayoutPanel();
            this.orderTitle = new Label();
            this.orderContext = new Label();
            this.badges = new FlowLayoutPanel();
            this.orderStatusLabel = new Label();
            this.paymentStatusLabel = new Label();
            this.previewLabel = new Label();
            this.itemsCard = new GroupBox();
            this.totals = new TableLayoutPanel();
            this.totalLabel = new Label();
            this.totalValue = new Label();
            this.reservationLabel = new Label();
            this.paymentCard = new GroupBox();
            this.paymentSummary = new Label();
            this.timelineCard = new GroupBox();
            this.footer = new FlowLayoutPanel();
            this.closeButton = new StaffButton();
            this.orderActionInput = new ComboBox();
            this.applyActionButton = new StaffButton();
            this.linesGrid = new DataGridView();
            this.productColumn = new DataGridViewTextBoxColumn();
            this.optionsColumn = new DataGridViewTextBoxColumn();
            this.quantityColumn = new DataGridViewTextBoxColumn();
            this.unitPriceColumn = new DataGridViewTextBoxColumn();
            this.lineTotalColumn = new DataGridViewTextBoxColumn();
            this.timelineGrid = new DataGridView();
            this.eventColumn = new DataGridViewTextBoxColumn();
            this.eventTimeColumn = new DataGridViewTextBoxColumn();
            this.eventNoteColumn = new DataGridViewTextBoxColumn();
            this.SuspendLayout();
            this.shell.SuspendLayout();
            this.scrollPanel.SuspendLayout();
            this.body.SuspendLayout();
            this.badges.SuspendLayout();
            this.itemsCard.SuspendLayout();
            this.totals.SuspendLayout();
            this.paymentCard.SuspendLayout();
            this.timelineCard.SuspendLayout();
            this.footer.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)this.linesGrid).BeginInit();
            ((System.ComponentModel.ISupportInitialize)this.timelineGrid).BeginInit();

            this.shell.ColumnCount = 1;
            this.shell.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.shell.Controls.Add(this.scrollPanel, 0, 0);
            this.shell.Controls.Add(this.footer, 0, 1);
            this.shell.Dock = DockStyle.Fill;
            this.shell.Name = "shell";
            this.shell.RowCount = 2;
            this.shell.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));
            this.shell.RowStyles.Add(new RowStyle(SizeType.Absolute, 58F));

            this.scrollPanel.AutoScroll = true;
            this.scrollPanel.Controls.Add(this.body);
            this.scrollPanel.Dock = DockStyle.Fill;
            this.scrollPanel.Margin = new Padding(0);
            this.scrollPanel.Name = "scrollPanel";
            this.scrollPanel.Padding = new Padding(22, 15, 22, 8);

            this.body.AutoSize = true;
            this.body.AutoSizeMode = AutoSizeMode.GrowAndShrink;
            this.body.ColumnCount = 1;
            this.body.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100F));
            this.body.Controls.Add(this.orderTitle, 0, 0);
            this.body.Controls.Add(this.orderContext, 0, 1);
            this.body.Controls.Add(this.badges, 0, 2);
            this.body.Controls.Add(this.itemsCard, 0, 3);
            this.body.Controls.Add(this.totals, 0, 4);
            this.body.Controls.Add(this.reservationLabel, 0, 5);
            this.body.Controls.Add(this.paymentCard, 0, 6);
            this.body.Controls.Add(this.timelineCard, 0, 7);
            this.body.Dock = DockStyle.Top;
            this.body.Name = "body";
            this.body.RowCount = 8;
            this.body.RowStyles.Add(new RowStyle(SizeType.Absolute, 44F));
            this.body.RowStyles.Add(new RowStyle(SizeType.Absolute, 28F));
            this.body.RowStyles.Add(new RowStyle(SizeType.Absolute, 37F));
            this.body.RowStyles.Add(new RowStyle(SizeType.Absolute, 138F));
            this.body.RowStyles.Add(new RowStyle(SizeType.Absolute, 37F));
            this.body.RowStyles.Add(new RowStyle(SizeType.Absolute, 27F));
            this.body.RowStyles.Add(new RowStyle(SizeType.Absolute, 66F));
            this.body.RowStyles.Add(new RowStyle(SizeType.Absolute, 171F));

            this.orderTitle.Dock = DockStyle.Fill;
            this.orderTitle.Font = new Font("Georgia", 21F, FontStyle.Bold);
            this.orderTitle.Margin = new Padding(0);
            this.orderTitle.Name = "orderTitle";
            this.orderTitle.Text = "Chi tiết đơn";
            this.orderTitle.TextAlign = ContentAlignment.MiddleLeft;

            this.orderContext.Dock = DockStyle.Fill;
            this.orderContext.ForeColor = Color.FromArgb(109, 96, 88);
            this.orderContext.Margin = new Padding(0);
            this.orderContext.Name = "orderContext";
            this.orderContext.TextAlign = ContentAlignment.MiddleLeft;

            this.badges.Controls.Add(this.orderStatusLabel);
            this.badges.Controls.Add(this.paymentStatusLabel);
            this.badges.Controls.Add(this.previewLabel);
            this.badges.Dock = DockStyle.Fill;
            this.badges.Margin = new Padding(0);
            this.badges.Name = "badges";
            this.badges.WrapContents = false;

            this.orderStatusLabel.AutoSize = true;
            this.orderStatusLabel.BackColor = Color.FromArgb(62, 39, 35);
            this.orderStatusLabel.ForeColor = Color.White;
            this.orderStatusLabel.Margin = new Padding(0, 3, 7, 0);
            this.orderStatusLabel.Name = "orderStatusLabel";
            this.orderStatusLabel.Padding = new Padding(8, 3, 8, 3);
            this.orderStatusLabel.Text = "Trạng thái đơn";

            this.paymentStatusLabel.AutoSize = true;
            this.paymentStatusLabel.BackColor = Color.FromArgb(240, 229, 214);
            this.paymentStatusLabel.ForeColor = Color.FromArgb(62, 39, 35);
            this.paymentStatusLabel.Margin = new Padding(0, 3, 7, 0);
            this.paymentStatusLabel.Name = "paymentStatusLabel";
            this.paymentStatusLabel.Padding = new Padding(8, 3, 8, 3);
            this.paymentStatusLabel.Text = "Thanh toán";

            this.previewLabel.AutoSize = true;
            this.previewLabel.BackColor = Color.FromArgb(245, 240, 232);
            this.previewLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.previewLabel.Margin = new Padding(0, 3, 7, 0);
            this.previewLabel.Name = "previewLabel";
            this.previewLabel.Padding = new Padding(8, 3, 8, 3);
            this.previewLabel.Text = "Dữ liệu mẫu";

            this.itemsCard.BackColor = Color.White;
            this.itemsCard.Controls.Add(this.linesGrid);
            this.itemsCard.Dock = DockStyle.Fill;
            this.itemsCard.ForeColor = Color.FromArgb(62, 39, 35);
            this.itemsCard.Margin = new Padding(0, 0, 0, 7);
            this.itemsCard.Name = "itemsCard";
            this.itemsCard.Padding = new Padding(7);
            this.itemsCard.Text = "Món trong đơn";

            this.paymentCard.BackColor = Color.White;
            this.paymentCard.Controls.Add(this.paymentSummary);
            this.paymentCard.Dock = DockStyle.Fill;
            this.paymentCard.ForeColor = Color.FromArgb(62, 39, 35);
            this.paymentCard.Margin = new Padding(0, 0, 0, 7);
            this.paymentCard.Name = "paymentCard";
            this.paymentCard.Padding = new Padding(7);
            this.paymentCard.Text = "Thanh toán";

            this.timelineCard.BackColor = Color.White;
            this.timelineCard.Controls.Add(this.timelineGrid);
            this.timelineCard.Dock = DockStyle.Fill;
            this.timelineCard.ForeColor = Color.FromArgb(62, 39, 35);
            this.timelineCard.Margin = new Padding(0, 0, 0, 7);
            this.timelineCard.Name = "timelineCard";
            this.timelineCard.Padding = new Padding(7);
            this.timelineCard.Text = "Lịch sử đơn";

            this.totals.ColumnCount = 2;
            this.totals.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 65F));
            this.totals.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 35F));
            this.totals.Controls.Add(this.totalLabel, 0, 0);
            this.totals.Controls.Add(this.totalValue, 1, 0);
            this.totals.Dock = DockStyle.Fill;
            this.totals.Margin = new Padding(0);
            this.totals.Name = "totals";
            this.totals.RowCount = 1;
            this.totals.RowStyles.Add(new RowStyle(SizeType.Percent, 100F));

            this.totalLabel.Dock = DockStyle.Fill;
            this.totalLabel.Font = new Font("Segoe UI", 11F, FontStyle.Bold);
            this.totalLabel.Margin = new Padding(0);
            this.totalLabel.Name = "totalLabel";
            this.totalLabel.Text = "Tổng tiền đơn";
            this.totalLabel.TextAlign = ContentAlignment.MiddleLeft;

            this.totalValue.Dock = DockStyle.Fill;
            this.totalValue.Font = new Font("Segoe UI", 11F, FontStyle.Bold);
            this.totalValue.Name = "totalValue";
            this.totalValue.TextAlign = ContentAlignment.MiddleRight;

            this.reservationLabel.Dock = DockStyle.Fill;
            this.reservationLabel.ForeColor = Color.FromArgb(109, 96, 88);
            this.reservationLabel.Margin = new Padding(0);
            this.reservationLabel.Name = "reservationLabel";

            this.paymentSummary.Dock = DockStyle.Fill;
            this.paymentSummary.ForeColor = Color.FromArgb(62, 39, 35);
            this.paymentSummary.Name = "paymentSummary";
            this.paymentSummary.Padding = new Padding(5, 0, 0, 0);
            this.paymentSummary.TextAlign = ContentAlignment.MiddleLeft;

            this.linesGrid.AccessibleName = "Món trong đơn";
            this.linesGrid.AllowUserToAddRows = false;
            this.linesGrid.AllowUserToDeleteRows = false;
            this.linesGrid.AllowUserToResizeRows = false;
            this.linesGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            this.linesGrid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
            this.linesGrid.BackgroundColor = Color.White;
            this.linesGrid.BorderStyle = BorderStyle.None;
            this.linesGrid.ColumnHeadersBorderStyle = DataGridViewHeaderBorderStyle.Single;
            this.linesGrid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(245, 240, 232);
            this.linesGrid.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(62, 39, 35);
            this.linesGrid.Columns.AddRange(new DataGridViewColumn[]
            {
                this.productColumn, this.optionsColumn, this.quantityColumn, this.unitPriceColumn, this.lineTotalColumn
            });
            this.linesGrid.DefaultCellStyle.Padding = new Padding(3, 2, 3, 2);
            this.linesGrid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(244, 232, 220);
            this.linesGrid.DefaultCellStyle.SelectionForeColor = Color.FromArgb(62, 39, 35);
            this.linesGrid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            this.linesGrid.Dock = DockStyle.Fill;
            this.linesGrid.EnableHeadersVisualStyles = false;
            this.linesGrid.GridColor = Color.FromArgb(228, 217, 203);
            this.linesGrid.MultiSelect = false;
            this.linesGrid.Name = "linesGrid";
            this.linesGrid.ReadOnly = true;
            this.linesGrid.RowHeadersVisible = false;
            this.linesGrid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;

            this.productColumn.FillWeight = 25F;
            this.productColumn.HeaderText = "Món";
            this.productColumn.Name = "productColumn";
            this.productColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.optionsColumn.FillWeight = 42F;
            this.optionsColumn.HeaderText = "Tùy chọn và ghi chú";
            this.optionsColumn.Name = "optionsColumn";
            this.optionsColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.quantityColumn.FillWeight = 7F;
            this.quantityColumn.HeaderText = "SL";
            this.quantityColumn.Name = "quantityColumn";
            this.quantityColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.quantityColumn.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleCenter;
            this.unitPriceColumn.FillWeight = 13F;
            this.unitPriceColumn.HeaderText = "Đơn giá";
            this.unitPriceColumn.Name = "unitPriceColumn";
            this.unitPriceColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.unitPriceColumn.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight;
            this.lineTotalColumn.FillWeight = 13F;
            this.lineTotalColumn.HeaderText = "Thành tiền";
            this.lineTotalColumn.Name = "lineTotalColumn";
            this.lineTotalColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.lineTotalColumn.DefaultCellStyle.Alignment = DataGridViewContentAlignment.MiddleRight;

            this.timelineGrid.AccessibleName = "Lịch sử đơn";
            this.timelineGrid.AllowUserToAddRows = false;
            this.timelineGrid.AllowUserToDeleteRows = false;
            this.timelineGrid.AllowUserToResizeRows = false;
            this.timelineGrid.AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill;
            this.timelineGrid.AutoSizeRowsMode = DataGridViewAutoSizeRowsMode.AllCells;
            this.timelineGrid.BackgroundColor = Color.White;
            this.timelineGrid.BorderStyle = BorderStyle.None;
            this.timelineGrid.ColumnHeadersBorderStyle = DataGridViewHeaderBorderStyle.Single;
            this.timelineGrid.ColumnHeadersDefaultCellStyle.BackColor = Color.FromArgb(245, 240, 232);
            this.timelineGrid.ColumnHeadersDefaultCellStyle.ForeColor = Color.FromArgb(62, 39, 35);
            this.timelineGrid.Columns.AddRange(new DataGridViewColumn[]
            {
                this.eventColumn, this.eventTimeColumn, this.eventNoteColumn
            });
            this.timelineGrid.DefaultCellStyle.Padding = new Padding(3, 2, 3, 2);
            this.timelineGrid.DefaultCellStyle.SelectionBackColor = Color.FromArgb(244, 232, 220);
            this.timelineGrid.DefaultCellStyle.SelectionForeColor = Color.FromArgb(62, 39, 35);
            this.timelineGrid.DefaultCellStyle.WrapMode = DataGridViewTriState.True;
            this.timelineGrid.Dock = DockStyle.Fill;
            this.timelineGrid.EnableHeadersVisualStyles = false;
            this.timelineGrid.GridColor = Color.FromArgb(228, 217, 203);
            this.timelineGrid.MultiSelect = false;
            this.timelineGrid.Name = "timelineGrid";
            this.timelineGrid.ReadOnly = true;
            this.timelineGrid.RowHeadersVisible = false;
            this.timelineGrid.SelectionMode = DataGridViewSelectionMode.FullRowSelect;

            this.eventColumn.FillWeight = 30F;
            this.eventColumn.HeaderText = "Trạng thái";
            this.eventColumn.Name = "eventColumn";
            this.eventColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.eventTimeColumn.FillWeight = 27F;
            this.eventTimeColumn.HeaderText = "Thời điểm";
            this.eventTimeColumn.Name = "eventTimeColumn";
            this.eventTimeColumn.SortMode = DataGridViewColumnSortMode.NotSortable;
            this.eventNoteColumn.FillWeight = 43F;
            this.eventNoteColumn.HeaderText = "Ghi chú";
            this.eventNoteColumn.Name = "eventNoteColumn";
            this.eventNoteColumn.SortMode = DataGridViewColumnSortMode.NotSortable;

            this.footer.BackColor = Color.White;
            this.footer.Controls.Add(this.closeButton);
            this.footer.Controls.Add(this.applyActionButton);
            this.footer.Controls.Add(this.orderActionInput);
            this.footer.Dock = DockStyle.Fill;
            this.footer.FlowDirection = FlowDirection.RightToLeft;
            this.footer.Margin = new Padding(0);
            this.footer.Name = "footer";
            this.footer.Padding = new Padding(17, 8, 17, 6);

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
            this.orderActionInput.AccessibleName = "Thao tác đơn mẫu";
            this.orderActionInput.DisplayMember = "Label";
            this.orderActionInput.DropDownStyle = ComboBoxStyle.DropDownList;
            this.orderActionInput.Margin = new Padding(0, 6, 6, 0);
            this.orderActionInput.Name = "orderActionInput";
            this.orderActionInput.Width = 214;
            this.orderActionInput.Visible = false;

            this.applyActionButton.Name = "applyActionButton";
            this.applyActionButton.Size = new Size(108, 34);
            this.applyActionButton.Text = "Thực hiện";
            this.applyActionButton.Visible = false;
            this.applyActionButton.Click += new System.EventHandler(this.applyActionButton_Click);

            this.AutoScaleMode = AutoScaleMode.Dpi;
            this.BackColor = Color.FromArgb(251, 248, 243);
            this.CancelButton = this.closeButton;
            this.ClientSize = new Size(786, 650);
            this.Controls.Add(this.shell);
            this.Font = new Font("Segoe UI", 10F);
            this.ForeColor = Color.FromArgb(62, 39, 35);
            this.MaximizeBox = false;
            this.MinimizeBox = false;
            this.MinimumSize = new Size(640, 485);
            this.Name = "OrderDetailForm";
            this.ShowInTaskbar = false;
            this.StartPosition = FormStartPosition.CenterParent;
            this.Text = "Chi tiết đơn hàng — Hiên Cà Phê";
            ((System.ComponentModel.ISupportInitialize)this.timelineGrid).EndInit();
            ((System.ComponentModel.ISupportInitialize)this.linesGrid).EndInit();
            this.footer.ResumeLayout(false);
            this.timelineCard.ResumeLayout(false);
            this.paymentCard.ResumeLayout(false);
            this.totals.ResumeLayout(false);
            this.itemsCard.ResumeLayout(false);
            this.badges.ResumeLayout(false);
            this.badges.PerformLayout();
            this.body.ResumeLayout(false);
            this.scrollPanel.ResumeLayout(false);
            this.scrollPanel.PerformLayout();
            this.shell.ResumeLayout(false);
            this.ResumeLayout(false);
        }
    }
}
