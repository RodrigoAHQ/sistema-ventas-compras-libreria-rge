using LibreriaRGE.Api.Entities;
using Microsoft.EntityFrameworkCore;

namespace LibreriaRGE.Api.Data;

/// <summary>
/// Mapea las tablas creadas por database/01_esquema.sql (la BD se crea con
/// los scripts SQL, no con migraciones de EF).
/// </summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Categoria> Categorias => Set<Categoria>();
    public DbSet<Subcategoria> Subcategorias => Set<Subcategoria>();
    public DbSet<Marca> Marcas => Set<Marca>();
    public DbSet<UnidadMedida> Unidades => Set<UnidadMedida>();
    public DbSet<FormaPago> FormasPago => Set<FormaPago>();
    public DbSet<Producto> Productos => Set<Producto>();
    public DbSet<ProductoAtributo> ProductoAtributos => Set<ProductoAtributo>();
    public DbSet<Cliente> Clientes => Set<Cliente>();
    public DbSet<Proveedor> Proveedores => Set<Proveedor>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Configuracion> Configuraciones => Set<Configuracion>();
    public DbSet<Serie> Series => Set<Serie>();
    public DbSet<Venta> Ventas => Set<Venta>();
    public DbSet<DetalleVenta> DetallesVenta => Set<DetalleVenta>();
    public DbSet<Compra> Compras => Set<Compra>();
    public DbSet<DetalleCompra> DetallesCompra => Set<DetalleCompra>();

    protected override void ConfigureConventions(ModelConfigurationBuilder b)
    {
        b.Properties<decimal>().HavePrecision(10, 2);
    }

    protected override void OnModelCreating(ModelBuilder b)
    {
        const string codigoSql = "Serie + '-' + RIGHT('000000' + CAST(Numero AS VARCHAR(6)), 6)";

        b.Entity<Categoria>(e => { e.ToTable("Categoria"); e.HasKey(x => x.IdCategoria); });
        b.Entity<Subcategoria>(e =>
        {
            e.ToTable("Subcategoria");
            e.HasKey(x => x.IdSubcategoria);
            e.HasOne(x => x.Categoria).WithMany().HasForeignKey(x => x.IdCategoria);
        });
        b.Entity<Marca>(e => { e.ToTable("Marca"); e.HasKey(x => x.IdMarca); });
        b.Entity<UnidadMedida>(e => { e.ToTable("UnidadMedida"); e.HasKey(x => x.IdUnidad); });
        b.Entity<FormaPago>(e => { e.ToTable("FormaPago"); e.HasKey(x => x.IdFormaPago); });
        b.Entity<Configuracion>(e => { e.ToTable("Configuracion"); e.HasKey(x => x.Clave); });
        b.Entity<Serie>(e =>
        {
            e.ToTable("Serie");
            e.HasKey(x => x.IdSerie);
            e.Property(x => x.Codigo).HasColumnName("Serie");
        });

        b.Entity<Producto>(e =>
        {
            e.ToTable("Producto");
            e.HasKey(x => x.IdProducto);
            e.Property(x => x.PrecioCompra).HasPrecision(8, 2);
            e.Property(x => x.PrecioVenta).HasPrecision(8, 2);
            e.HasOne(x => x.Categoria).WithMany().HasForeignKey(x => x.IdCategoria);
            e.HasOne(x => x.Subcategoria).WithMany().HasForeignKey(x => x.IdSubcategoria);
            e.HasOne(x => x.Marca).WithMany().HasForeignKey(x => x.IdMarca);
            e.HasOne(x => x.Unidad).WithMany().HasForeignKey(x => x.IdUnidad);
            e.HasMany(x => x.Atributos).WithOne().HasForeignKey(x => x.IdProducto);
        });
        b.Entity<ProductoAtributo>(e => { e.ToTable("ProductoAtributo"); e.HasKey(x => x.IdProductoAtributo); });

        b.Entity<Cliente>(e => { e.ToTable("Cliente"); e.HasKey(x => x.IdCliente); });
        b.Entity<Proveedor>(e => { e.ToTable("Proveedor"); e.HasKey(x => x.IdProveedor); });
        b.Entity<Usuario>(e => { e.ToTable("Usuario"); e.HasKey(x => x.IdUsuario); });

        b.Entity<Venta>(e =>
        {
            e.ToTable("Venta");
            e.HasKey(x => x.IdVenta);
            e.Property(x => x.Codigo).HasComputedColumnSql(codigoSql, stored: true);
            e.Property(x => x.PorcentajeIgv).HasPrecision(5, 2);
            e.HasOne(x => x.Cliente).WithMany().HasForeignKey(x => x.IdCliente);
            e.HasOne(x => x.FormaPago).WithMany().HasForeignKey(x => x.IdFormaPago);
            e.HasOne(x => x.UsuarioCreacion).WithMany().HasForeignKey(x => x.IdUsuarioCreacion);
            e.HasOne(x => x.UsuarioAnulacion).WithMany().HasForeignKey(x => x.IdUsuarioAnulacion);
            e.HasMany(x => x.Detalles).WithOne().HasForeignKey(x => x.IdVenta);
        });
        b.Entity<DetalleVenta>(e =>
        {
            e.ToTable("DetalleVenta");
            e.HasKey(x => x.IdDetalleVenta);
            e.HasOne(x => x.Producto).WithMany().HasForeignKey(x => x.IdProducto);
        });

        b.Entity<Compra>(e =>
        {
            e.ToTable("Compra");
            e.HasKey(x => x.IdCompra);
            e.Property(x => x.Codigo).HasComputedColumnSql(codigoSql, stored: true);
            e.Property(x => x.PorcentajeIgv).HasPrecision(5, 2);
            e.HasOne(x => x.Proveedor).WithMany().HasForeignKey(x => x.IdProveedor);
            e.HasOne(x => x.FormaPago).WithMany().HasForeignKey(x => x.IdFormaPago);
            e.HasOne(x => x.UsuarioCreacion).WithMany().HasForeignKey(x => x.IdUsuarioCreacion);
            e.HasOne(x => x.UsuarioAnulacion).WithMany().HasForeignKey(x => x.IdUsuarioAnulacion);
            e.HasMany(x => x.Detalles).WithOne().HasForeignKey(x => x.IdCompra);
        });
        b.Entity<DetalleCompra>(e =>
        {
            e.ToTable("DetalleCompra");
            e.HasKey(x => x.IdDetalleCompra);
            e.HasOne(x => x.Producto).WithMany().HasForeignKey(x => x.IdProducto);
        });
    }
}
