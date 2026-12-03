using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal sealed class SampleRow
    {
        public SampleRow(object record, string status, params string[] cells)
        {
            Record = record;
            Status = status;
            Cells = cells;
        }

        public object Record { get; }
        public string Status { get; }
        public string[] Cells { get; }
        public string[] CsvCells { get; set; }
        public DateTime? Date { get; set; }
        public bool Simulated { get; set; }
    }

    internal sealed class SampleAction
    {
        public SampleAction(string label, Func<IWin32Window, bool> execute, bool primary = false)
        {
            Label = label;
            Execute = execute;
            Primary = primary;
        }

        public string Label { get; }
        public Func<IWin32Window, bool> Execute { get; }
        public bool Primary { get; }
    }

    internal sealed class SamplePage
    {
        public SamplePage(string description, string[] columns, Func<IEnumerable<SampleRow>> rows)
        {
            Description = description;
            Columns = columns;
            Rows = rows;
        }

        public string Description { get; }
        public string[] Columns { get; }
        public Func<IEnumerable<SampleRow>> Rows { get; }
        public string FilterLabel { get; set; } = "Trạng thái";
        public bool FilterDates { get; set; }
        public bool FilterMode { get; set; }
        public bool Export { get; set; }
        public SampleAction Create { get; set; }
        public Func<SampleRow, IEnumerable<SampleAction>> Actions { get; set; }
        public Func<IReadOnlyList<SampleRow>, string[]> Summary { get; set; }
    }

    internal sealed class SampleField
    {
        public SampleField(string label, string value = "", int length = 100)
        {
            Label = label;
            Value = value;
            Length = length;
        }

        public string Label { get; }
        public string Value { get; }
        public int Length { get; }
        public string[] Choices { get; set; }
        public DateTime? Date { get; set; }
        public bool Locked { get; set; }
        public bool Password { get; set; }
    }

    internal sealed class SampleForm
    {
        public SampleForm(string title, string description)
        {
            Title = title;
            Description = description;
        }

        public string Title { get; }
        public string Description { get; }
        public SampleField[] Fields { get; set; } = new SampleField[0];
        public string[] Columns { get; set; } = new string[0];
        public string[][] Rows { get; set; } = new string[0][];
        public string[][] LineChoices { get; set; }
        public Func<SampleValues, string> Save { get; set; }
        public string SaveLabel { get; set; } = "Lưu bản mẫu";
    }

    internal sealed class SampleValues
    {
        public SampleValues(string[] fields, string[][] lines)
        {
            Fields = fields;
            Lines = lines;
        }

        public string[] Fields { get; }
        public string[][] Lines { get; }
    }

    internal static class SampleDialogs
    {
        public static bool Open(IWin32Window owner, SampleForm form)
        {
            using (var dialog = new SampleEditorForm(form))
            {
                return dialog.ShowDialog(owner) == DialogResult.OK;
            }
        }

        public static SampleAction View(string label, SampleForm form)
        {
            return new SampleAction(label, owner => Open(owner, form));
        }

        public static SampleAction Edit(string label, SampleForm form, bool primary = false)
        {
            return new SampleAction(label, owner => Open(owner, form), primary);
        }

        public static SampleAction Confirm(string label, string text, Func<string> commit)
        {
            return new SampleAction(label, owner => Open(owner, new SampleForm(label, text)
            {
                SaveLabel = "Xác nhận",
                Save = data => commit()
            }), true);
        }
    }
}
