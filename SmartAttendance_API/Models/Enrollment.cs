using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace SmartAttendance_API.Models
{
    [Table("Enrollment")]
    public class Enrollment
    {
        [Key]
        [DatabaseGenerated(DatabaseGeneratedOption.None)]
        public int Eid { get; set; }

        [StringLength(50)]
        public string sid { get; set; }

        public int? sec_id { get; set; }

        public int? session_id { get; set; }
    }
}

