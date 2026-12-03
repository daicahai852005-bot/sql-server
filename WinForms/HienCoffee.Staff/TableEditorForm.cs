using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class TableEditorForm : Form
    {
        private readonly HashSet<string> existingCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private readonly bool requireDeactivationConfirmation;
        private readonly bool hasOpenOrders;

        public TableEditorForm()
        {
            InitializeComponent();
            statusInput.SelectedIndex = 0;
        }

        internal TableEditorForm(string code, bool active, bool hasOpenOrders, IEnumerable<string> existingCodes) : this()
        {
            this.existingCodes.UnionWith(existingCodes);
            requireDeactivationConfirmation = code != null && active;
            this.hasOpenOrders = hasOpenOrders;

            titleLabel.Text = code == null ? "Thêm bàn" : "Sửa bàn";
            codeInput.Text = code ?? string.Empty;
            statusInput.SelectedIndex = active ? 0 : 1;
            UpdateConfirmation();
        }

        internal string TableCode { get; private set; }
        internal bool IsTableActive { get; private set; }

        private void statusInput_SelectedIndexChanged(object sender, EventArgs e)
        {
            UpdateConfirmation();
        }

        private void UpdateConfirmation()
        {
            confirmInactive.Visible = requireDeactivationConfirmation && statusInput.SelectedIndex == 1;
            confirmInactive.Checked = false;
            messageLabel.Text = string.Empty;
        }

        private void saveButton_Click(object sender, EventArgs e)
        {
            string code = codeInput.Text.Trim().ToUpperInvariant();
            bool active = statusInput.SelectedIndex == 0;

            if (!Regex.IsMatch(code, @"\A[A-Z0-9][A-Z0-9_-]{0,19}\z"))
            {
                messageLabel.Text = "Mã bàn gồm 1–20 ký tự. Dùng chữ Latin không dấu, số, dấu gạch ngang hoặc gạch dưới.";
                codeInput.Focus();
                return;
            }
            if (existingCodes.Contains(code))
            {
                messageLabel.Text = "Mã bàn đã tồn tại.";
                codeInput.Focus();
                return;
            }
            if (!active && hasOpenOrders)
            {
                messageLabel.Text = "Bàn vẫn có đơn đang xử lý. Hãy xử lý các đơn trước khi ngừng bàn.";
                statusInput.Focus();
                return;
            }
            if (!active && requireDeactivationConfirmation && !confirmInactive.Checked)
            {
                messageLabel.Text = "Xác nhận việc ngừng hoạt động trước khi lưu.";
                confirmInactive.Focus();
                return;
            }

            TableCode = code;
            IsTableActive = active;
            DialogResult = DialogResult.OK;
        }
    }
}
