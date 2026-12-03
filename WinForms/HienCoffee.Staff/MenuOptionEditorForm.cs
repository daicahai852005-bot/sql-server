using System;
using System.Collections.Generic;
using System.Globalization;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class MenuOptionEditorForm : Form
    {
        private readonly HashSet<string> existingNames = new HashSet<string>(StringComparer.Ordinal);
        private bool confirmWhenDeactivating;
        private string itemLabel = "topping";

        public MenuOptionEditorForm()
        {
            InitializeComponent();
            statusInput.SelectedIndex = 0;
        }

        internal MenuOptionEditorForm(MenuOption option, IEnumerable<string> existingNames, string itemLabel,
            string caption) : this()
        {
            this.itemLabel = itemLabel;
            this.existingNames.UnionWith(existingNames);
            confirmWhenDeactivating = option?.Active == true;

            titleLabel.Text = (option == null ? "Thêm " : "Sửa ") + itemLabel;
            nameLabel.Text = "Tên " + itemLabel;
            nameInput.AccessibleName = nameLabel.Text;
            priceLabel.Text = caption + " (₫)";
            priceInput.AccessibleName = priceLabel.Text;
            confirmInactive.Text = "Xác nhận ngừng hoạt động";
            nameInput.Text = option?.Name ?? string.Empty;
            priceInput.Text = (option?.Price ?? 0).ToString(CultureInfo.InvariantCulture);
            statusInput.SelectedIndex = option?.Active == false ? 1 : 0;
            UpdateConfirmation();
        }

        internal string OptionName { get; private set; }
        internal long OptionPrice { get; private set; }
        internal bool IsOptionActive { get; private set; }

        private void statusInput_SelectedIndexChanged(object sender, EventArgs e)
        {
            UpdateConfirmation();
        }

        private void UpdateConfirmation()
        {
            confirmInactive.Visible = confirmWhenDeactivating && statusInput.SelectedIndex == 1;
            confirmInactive.Checked = false;
            messageLabel.Text = string.Empty;
        }

        private void saveButton_Click(object sender, EventArgs e)
        {
            string name = nameInput.Text.Trim();
            bool active = statusInput.SelectedIndex == 0;

            if (string.IsNullOrEmpty(name))
            {
                messageLabel.Text = "Vui lòng nhập tên " + itemLabel + ".";
                nameInput.Focus();
                return;
            }
            if (existingNames.Contains(name))
            {
                messageLabel.Text = "Tên " + itemLabel + " đã tồn tại.";
                nameInput.Focus();
                return;
            }
            if (!long.TryParse(priceInput.Text.Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out long price))
            {
                messageLabel.Text = "Số tiền phải là số nguyên VND không âm trong phạm vi hỗ trợ.";
                priceInput.Focus();
                return;
            }
            if (!active && confirmWhenDeactivating && !confirmInactive.Checked)
            {
                messageLabel.Text = "Xác nhận việc ngừng hoạt động trước khi lưu.";
                confirmInactive.Focus();
                return;
            }

            OptionName = name;
            OptionPrice = price;
            IsOptionActive = active;
            DialogResult = DialogResult.OK;
        }
    }
}
