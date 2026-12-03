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

            while (true)
            {
                SqlStaffClient authenticated;
                using (var login = new LoginForm())
                {
                    if (login.ShowDialog() != DialogResult.OK) return;
                    authenticated = login.Authenticated;
                }

                if (authenticated == null) return;

                using (authenticated)
                using (var main = new SqlStaffForm(authenticated))
                {
                    Application.Run(main);
                    if (!main.SignInAgain) return;
                }
            }
        }
    }
}
