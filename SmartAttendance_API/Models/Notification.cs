using System;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("Notification")]
    public class Notification
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int NotId { get; set; }

        [StringLength(50)]
        public string sid { get; set; }

        [StringLength(100)]
        public string Title { get; set; }

        public string Message { get; set; }

        public DateTime? Date { get; set; }

        public bool? IsRead { get; set; }

        public int? tid { get; set; }

        public bool? is_cleared { get; set; }
    }
}
