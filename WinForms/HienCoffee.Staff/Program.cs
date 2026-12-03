using System;
using System.Windows.Forms;

namespace HienCoffee.Staff
{
    internal static class Program
    {
        [STAThread]
        private static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            SqlStaffClient authenticated;
            using (var login = new LoginForm())
            {
                if (login.ShowDialog() != DialogResult.OK)
                {
                    return;
                }
                authenticated = login.Authenticated;
            }

            if (authenticated == null)
            {
                Application.Run(new Form1());
                return;
            }

            using (authenticated)
            using (var main = new SqlStaffForm(authenticated))
            {
                Application.Run(main);
            }
        }
    }
}
