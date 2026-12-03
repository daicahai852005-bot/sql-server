using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Text;

namespace HienCoffee.Staff
{
    internal sealed class MenuPreviewCatalog
    {
        public static readonly CultureInfo Vietnamese = CultureInfo.GetCultureInfo("vi-VN");
        public static readonly StringComparer NameComparer = StringComparer.Create(Vietnamese, true);

        public MenuPreviewCatalog()
        {
            var coffee = new MenuCategory("Cà phê");
            var matcha = new MenuCategory("Matcha");
            var tea = new MenuCategory("Trà");
            var pearls = new MenuOption("Trân châu", 5000);
            var jelly = new MenuOption("Thạch cà phê", 5000);
            var cream = new MenuOption("Kem sữa", 10000);
            Toppings = new List<MenuOption> { pearls, jelly, cream };

            Categories = new List<MenuCategory> { coffee, matcha, tea };
            Products = new List<MenuProduct>
            {
                new MenuProduct("Cà phê sữa", coffee, 35000, "Cà phê phin đậm vị, quyện cùng sữa đặc.", MenuPhoto.CoffeeMilk, true, true),
                new MenuProduct("Bạc xỉu", coffee, 40000, "Vị sữa béo dịu với một lớp cà phê thơm.", MenuPhoto.BacXiu, false, true),
                new MenuProduct("Matcha Latte", matcha, 45000, "Matcha thơm nhẹ hòa cùng sữa tươi.", MenuPhoto.Matcha, false, true),
                new MenuProduct("Trà đào cam sả", tea, 50000, "Trà mát cùng đào, cam và hương sả.", MenuPhoto.PeachTea, false, true)
            };

            foreach (MenuProduct product in Products)
            {
                product.Sizes.Add(new MenuOption("S", 0));
                product.Sizes.Add(new MenuOption("M", 5000));
                product.Sizes.Add(new MenuOption("L", 10000));
            }
            Products[0].Toppings.AddRange(new[] { jelly, cream });
            Products[1].Toppings.AddRange(new[] { jelly, pearls });
            Products[2].Toppings.AddRange(new[] { pearls, cream });
            Products[3].Toppings.Add(pearls);
        }

        public List<MenuCategory> Categories { get; }
        public List<MenuProduct> Products { get; }
        public List<MenuOption> Toppings { get; }

        public static string SearchKey(string text)
        {
            string normalized = text.Trim().ToLower(Vietnamese).Normalize(NormalizationForm.FormD);
            var key = new StringBuilder(normalized.Length);
            foreach (char character in normalized)
            {
                if (CharUnicodeInfo.GetUnicodeCategory(character) != UnicodeCategory.NonSpacingMark)
                {
                    key.Append(character == 'đ' ? 'd' : character);
                }
            }
            return key.ToString();
        }
    }

    internal sealed class MenuCategory
    {
        public MenuCategory(string name)
        {
            Name = name;
            Active = true;
        }

        public string Name { get; set; }
        public bool Active { get; set; }

        public override string ToString() => Name;
    }

    internal sealed class MenuProduct
    {
        public MenuProduct(string name, MenuCategory category, long price, string description, MenuPhoto photo, bool active, bool available, Guid? id = null)
        {
            Name = name;
            Category = category;
            Price = price;
            Id = id ?? Guid.NewGuid();
            Description = description;
            Photo = photo;
            Active = active;
            Available = available;
        }

        public string Name { get; }
        public MenuCategory Category { get; }
        public Guid Id { get; }
        public long Price { get; }
        public string Description { get; }
        public MenuPhoto Photo { get; }
        public bool Active { get; }
        public bool Available { get; }
        public List<MenuOption> Sizes { get; } = new List<MenuOption>();
        public List<MenuOption> Toppings { get; } = new List<MenuOption>();
    }

    internal sealed class MenuOption
    {
        public MenuOption(string name, long price)
        {
            Name = name;
            Price = price;
            Active = true;
        }

        public string Name { get; set; }
        public long Price { get; set; }
        public Guid Id { get; } = Guid.NewGuid();
        public bool Active { get; set; }

        public override string ToString() => Name;
    }

    internal sealed class MenuPhoto
    {
        public static readonly MenuPhoto None = new MenuPhoto("Không dùng ảnh", null);
        public static readonly MenuPhoto CoffeeMilk = new MenuPhoto("Cà phê sữa", "ca-phe-sua.jpg");
        public static readonly MenuPhoto BacXiu = new MenuPhoto("Bạc xỉu", "bac-xiu.jpg");
        public static readonly MenuPhoto Matcha = new MenuPhoto("Matcha Latte", "matcha-latte.jpg");
        public static readonly MenuPhoto PeachTea = new MenuPhoto("Trà đào cam sả", "tra-dao.jpg");
        public static readonly IReadOnlyList<MenuPhoto> Options = new[] { None, CoffeeMilk, BacXiu, Matcha, PeachTea };

        internal static readonly MenuPhoto StoredUpload = new MenuPhoto("Giữ ảnh đã tải lên", null);
        internal static readonly MenuPhoto UploadChoice = new MenuPhoto("Tải ảnh từ máy…", null);

        private readonly string fileName;

        private MenuPhoto(string name, string fileName)
        {
            Name = name;
            this.fileName = fileName;
        }

        public string Name { get; }
        internal byte[] UploadedBytes { get; private set; }
        internal string LocalPath => fileName == null ? null : "/images/hien/" + Path.ChangeExtension(fileName, ".webp");
        public override string ToString() => Name;

        internal static MenuPhoto FromUpload(string name, byte[] bytes) => new MenuPhoto(name, null) { UploadedBytes = bytes };

        public Bitmap Open()
        {
            if (UploadedBytes != null)
            {
                using (var stream = new MemoryStream(UploadedBytes))
                using (var uploaded = Image.FromStream(stream))
                    return new Bitmap(uploaded);
            }
            if (fileName == null)
            {
                return null;
            }

            using (Stream resource = typeof(MenuPhoto).Assembly.GetManifestResourceStream("HienCoffee.Staff.Assets." + fileName))
            {
                if (resource == null)
                {
                    return null;
                }

                using (Image image = Image.FromStream(resource))
                {
                    return new Bitmap(image);
                }
            }
        }
    }
}
