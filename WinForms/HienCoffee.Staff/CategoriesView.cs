using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class CategoriesView : UserControl
    {
        private List<MenuCategory> categories;

        public CategoriesView()
        {
            InitializeComponent();
            statusFilter.SelectedIndex = 0;
        }

        internal void BindMenu(MenuPreviewCatalog catalog)
        {
            categories = catalog.Categories;
            RefreshCategories();
        }

        private void filters_Changed(object sender, EventArgs e)
        {
            RefreshCategories();
        }

        private void RefreshCategories(MenuCategory selected = null)
        {
            if (categories == null)
            {
                return;
            }

            string query = MenuPreviewCatalog.SearchKey(searchInput.Text);
            int filter = statusFilter.SelectedIndex;
            var filtered = categories
                .Where(item => (filter <= 0 || item.Active == (filter == 1)) && MenuPreviewCatalog.SearchKey(item.Name).Contains(query))
                .OrderBy(item => item.Name, MenuPreviewCatalog.NameComparer)
                .ToList();

            categoryGrid.Rows.Clear();
            DataGridViewRow selectedRow = null;
            foreach (MenuCategory item in filtered)
            {
                int index = categoryGrid.Rows.Add(item.Name, item.Active ? "Hoạt động" : "Đã ngừng");
                DataGridViewRow row = categoryGrid.Rows[index];
                row.Tag = item;
                row.Cells[1].Style.ForeColor = item.Active
                    ? Color.FromArgb(40, 91, 65)
                    : Color.FromArgb(109, 96, 88);
                if (item == selected)
                {
                    selectedRow = row;
                }
            }

            categoryGrid.Visible = filtered.Count != 0;
            emptyState.Visible = filtered.Count == 0;
            resultLabel.Text = filtered.Count + " danh mục";
            if (selectedRow != null)
            {
                categoryGrid.CurrentCell = selectedRow.Cells[0];
            }
        }

        private void addButton_Click(object sender, EventArgs e)
        {
            OpenEditor(null);
        }

        private void categoryGrid_CellContentClick(object sender, DataGridViewCellEventArgs e)
        {
            if (e.RowIndex >= 0 && e.ColumnIndex == editColumn.Index)
            {
                OpenEditor((MenuCategory)categoryGrid.Rows[e.RowIndex].Tag);
            }
        }

        private void OpenEditor(MenuCategory selected)
        {
            var existingNames = categories.Where(item => item != selected).Select(item => item.Name);
            using (var editor = new CategoryEditorForm(selected?.Name, selected?.Active ?? true, existingNames))
            {
                if (editor.ShowDialog(FindForm()) != DialogResult.OK)
                {
                    return;
                }

                MenuCategory category = selected ?? new MenuCategory(editor.CategoryName);
                category.Name = editor.CategoryName;
                category.Active = editor.IsCategoryActive;
                if (selected == null)
                {
                    categories.Add(category);
                }

                searchInput.Clear();
                statusFilter.SelectedIndex = 0;
                RefreshCategories(category);
            }
        }
    }
}
