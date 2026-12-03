using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    public partial class SampleEditorForm : Form
    {
        private readonly List<Control> editors = new List<Control>();
        private SampleForm form;

        public SampleEditorForm()
        {
            InitializeComponent();
        }

        internal SampleEditorForm(SampleForm form) : this()
        {
            this.form = form;
            titleLabel.Text = form.Title;
            descriptionLabel.Text = form.Description;
            saveButton.Visible = form.Save != null;
            saveButton.Text = form.SaveLabel;
            if (form.Save != null)
            {
                AcceptButton = saveButton;
            }

            fieldsGrid.RowStyles.Clear();
            fieldsGrid.RowCount = form.Fields.Length;
            for (int index = 0; index < form.Fields.Length; index++)
            {
                AddField(form.Fields[index], index);
            }
            fieldsGrid.Visible = form.Fields.Length != 0;
            ConfigureLines();
            bodyGrid.RowStyles[2].Height = form.Columns.Length == 0 ? 0 : 230;
        }

        private void AddField(SampleField field, int index)
        {
            Control editor;
            if (field.Choices != null)
            {
                var choices = new ComboBox { DropDownStyle = ComboBoxStyle.DropDownList };
                choices.Items.AddRange(field.Choices);
                choices.SelectedItem = field.Value;
                if (choices.SelectedIndex < 0 && choices.Items.Count != 0)
                {
                    choices.SelectedIndex = 0;
                }
                editor = choices;
            }
            else if (field.Date.HasValue)
            {
                editor = new DateTimePicker
                {
                    Format = DateTimePickerFormat.Custom, CustomFormat = "dd/MM/yyyy", Value = field.Date.Value
                };
            }
            else
            {
                editor = new TextBox
                {
                    Text = field.Value ?? "", MaxLength = field.Length, ReadOnly = field.Locked, UseSystemPasswordChar = field.Password
                };
            }

            editor.Enabled = !field.Locked || editor is TextBox;
            editor.Name = "field" + index;
            editor.AccessibleName = field.Label;
            editor.Margin = new Padding(5, 4, 0, 3);
            var frame = StaffStyle.InputFrame(editor);
            frame.Dock = DockStyle.Fill;
            fieldsGrid.RowStyles.Add(new RowStyle(SizeType.Absolute, 36F));
            fieldsGrid.Controls.Add(new Label
            {
                Dock = DockStyle.Fill, Text = field.Label, TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true
            }, 0, index);
            fieldsGrid.Controls.Add(frame, 1, index);
            editors.Add(editor);
        }

        private void ConfigureLines()
        {
            bool editable = form.LineChoices != null;
            detailGrid.Visible = form.Columns.Length != 0;
            detailGrid.ReadOnly = !editable;
            detailGrid.AllowUserToAddRows = editable;
            detailGrid.AllowUserToDeleteRows = editable;

            for (int index = 0; index < form.Columns.Length; index++)
            {
                string[] choices = editable && index < form.LineChoices.Length ? form.LineChoices[index] : null;
                DataGridViewColumn column;
                if (choices == null)
                {
                    column = new DataGridViewTextBoxColumn { MaxInputLength = 100 };
                }
                else
                {
                    var select = new DataGridViewComboBoxColumn { FlatStyle = FlatStyle.Flat };
                    select.Items.AddRange(choices);
                    column = select;
                }
                column.HeaderText = form.Columns[index];
                column.SortMode = DataGridViewColumnSortMode.NotSortable;
                detailGrid.Columns.Add(column);
            }

            foreach (string[] row in form.Rows)
            {
                detailGrid.Rows.Add(row.Cast<object>().ToArray());
            }
        }

        private void saveButton_Click(object sender, EventArgs e)
        {
            if (form?.Save == null)
            {
                return;
            }

            detailGrid.EndEdit();
            string[] values = editors.Select(editor => editor is DateTimePicker date
                ? date.Value.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture)
                : editor is TextBox input && input.UseSystemPasswordChar ? input.Text : editor.Text.Trim()).ToArray();
            var lines = detailGrid.Rows.Cast<DataGridViewRow>()
                .Where(row => !row.IsNewRow)
                .Select(row => row.Cells.Cast<DataGridViewCell>().Select(cell => Convert.ToString(cell.Value).Trim()).ToArray())
                .Where(row => row.Any(value => value.Length != 0))
                .ToArray();

            string problem;
            try { problem = form.Save(new SampleValues(values, lines)); }
            catch (OverflowException) { problem = "Số liệu vượt giới hạn của bản mẫu."; }
            if (!string.IsNullOrEmpty(problem))
            {
                messageLabel.Text = problem;
                return;
            }

            DialogResult = DialogResult.OK;
        }
    }
}
