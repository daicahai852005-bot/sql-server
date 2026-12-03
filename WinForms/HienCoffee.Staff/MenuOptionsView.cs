using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class MenuOptionsView : UserControl
    {
        private List<MenuOption> options;
        private string itemLabel = "topping";
        private string priceLabel = "Giá";

        public MenuOptionsView()
        {
            InitializeComponent();
            statusFilter.SelectedIndex = 0;
        }

        internal void BindOptions(List<MenuOption> source, bool sizes)
        {
            options = source;
            itemLabel = sizes ? "kích cỡ" : "topping";
            priceLabel = sizes ? "Phụ thu" : "Giá";
            searchLabel.Text = "Tìm " + itemLabel;
            searchInput.AccessibleName = searchLabel.Text;
            addButton.Text = "+ Thêm " + itemLabel;
            optionGrid.AccessibleName = "Danh sách " + itemLabel;
            nameColumn.HeaderText = sizes ? "Kích cỡ" : "Tên topping";
            priceColumn.HeaderText = priceLabel;
            RefreshOptions();
        }

        private void filters_Changed(object sender, EventArgs e)
        {
            RefreshOptions();
        }

        private void RefreshOptions(MenuOption selected = null)
        {
            if (options == null)
            {
                return;
            }

            string query = MenuPreviewCatalog.SearchKey(searchInput.Text);
            int filter = statusFilter.SelectedIndex;
            var filtered = options
                .Where(item => (filter <= 0 || item.Active == (filter == 1)) &&
                    MenuPreviewCatalog.SearchKey(item.Name).Contains(query))
                .OrderBy(item => item.Name, MenuPreviewCatalog.NameComparer)
                .ToList();

            optionGrid.Rows.Clear();
            DataGridViewRow selectedRow = null;
            foreach (MenuOption item in filtered)
            {
                int index = optionGrid.Rows.Add(item.Name,
                    item.Price.ToString("N0", MenuPreviewCatalog.Vietnamese) + " ₫",
                    item.Active ? "Hoạt động" : "Đã ngừng");
                DataGridViewRow row = optionGrid.Rows[index];
                row.Tag = item;
                row.Cells[2].Style.ForeColor = item.Active
                    ? Color.FromArgb(40, 91, 65)
                    : Color.FromArgb(109, 96, 88);
                if (item == selected)
                {
                    selectedRow = row;
                }
            }

            optionGrid.Visible = filtered.Count != 0;
            emptyState.Visible = filtered.Count == 0;
            emptyState.Text = options.Count == 0 ? "Chưa có " + itemLabel : "Không tìm thấy " + itemLabel;
            resultLabel.Text = filtered.Count + " " + itemLabel;
            if (selectedRow != null)
            {
                optionGrid.CurrentCell = selectedRow.Cells[0];
            }
        }

        private void addButton_Click(object sender, EventArgs e)
        {
            OpenEditor(null);
        }

        private void optionGrid_CellContentClick(object sender, DataGridViewCellEventArgs e)
        {
            if (e.RowIndex >= 0 && e.ColumnIndex == editColumn.Index)
            {
                OpenEditor((MenuOption)optionGrid.Rows[e.RowIndex].Tag);
            }
        }

        private void OpenEditor(MenuOption selected)
        {
            var existingNames = options.Where(item => item != selected).Select(item => item.Name);
            using (var editor = new MenuOptionEditorForm(selected, existingNames, itemLabel, priceLabel))
            {
                if (editor.ShowDialog(FindForm()) != DialogResult.OK)
                {
                    return;
                }

                MenuOption option = selected ?? new MenuOption(editor.OptionName, editor.OptionPrice);
                option.Name = editor.OptionName;
                option.Price = editor.OptionPrice;
                option.Active = editor.IsOptionActive;
                if (selected == null)
                {
                    options.Add(option);
                }

                searchInput.Clear();
                statusFilter.SelectedIndex = 0;
                RefreshOptions(option);
            }
        }
    }
}
